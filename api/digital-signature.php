<?php
/**
 * API التوقيع الرقمي
 * Digital Signature API
 */

require_once 'config.php';
require_once 'jwt.php';

// إعداد CORS
setCORSHeaders();

try {
    $method = $_SERVER['REQUEST_METHOD'];
    $user = Auth::requireRole(['admin', 'manager']);
    
    switch ($method) {
        case 'GET':
            handleGetSignatures($user);
            break;
            
        case 'POST':
            handleCreateSignature($user);
            break;
            
        case 'PUT':
            handleUpdateSignature($user);
            break;
            
        default:
            sendError('طريقة الطلب غير مدعومة', 405);
    }
    
} catch (Exception $e) {
    logError("Digital Signature API error: " . $e->getMessage());
    sendError($e->getMessage());
}

/**
 * جلب التوقيعات الرقمية
 */
function handleGetSignatures($user) {
    $db = getDB();
    
    $action = $_GET['action'] ?? 'list';
    
    switch ($action) {
        case 'pending':
            // المعاملات المعتمدة بانتظار التوقيع الرقمي
            $sql = "
                SELECT 
                    t.*,
                    s.service_name,
                    u.full_name as citizen_name,
                    u.national_id as citizen_national_id
                FROM transactions t
                JOIN services s ON t.service_id = s.service_id
                JOIN users u ON t.citizen_id = u.user_id
                LEFT JOIN digital_signatures ds ON t.transaction_id = ds.transaction_id AND ds.is_active = 1
                WHERE t.status = 'approved' AND ds.signature_id IS NULL
                ORDER BY t.last_updated DESC
            ";
            break;
            
        case 'signed':
            // المعاملات الموقعة رقمياً
            $sql = "
                SELECT 
                    t.*,
                    s.service_name,
                    u.full_name as citizen_name,
                    u.national_id as citizen_national_id,
                    ds.unique_code,
                    ds.signature_date,
                    ds.signature_notes,
                    signer.full_name as signer_name
                FROM transactions t
                JOIN services s ON t.service_id = s.service_id
                JOIN users u ON t.citizen_id = u.user_id
                JOIN digital_signatures ds ON t.transaction_id = ds.transaction_id AND ds.is_active = 1
                JOIN users signer ON ds.signed_by = signer.user_id
                ORDER BY ds.signature_date DESC
            ";
            break;
            
        case 'codes':
            // رموز التوقيع
            $sql = "
                SELECT 
                    sc.*,
                    creator.full_name as creator_name,
                    t.transaction_id as used_transaction_id
                FROM signature_codes sc
                JOIN users creator ON sc.created_by = creator.user_id
                LEFT JOIN transactions t ON sc.used_for_transaction = t.transaction_id
                ORDER BY sc.created_at DESC
                LIMIT 50
            ";
            break;
            
        default:
            // جميع التوقيعات
            $sql = "
                SELECT 
                    ds.*,
                    t.transaction_id,
                    s.service_name,
                    u.full_name as citizen_name,
                    signer.full_name as signer_name
                FROM digital_signatures ds
                JOIN transactions t ON ds.transaction_id = t.transaction_id
                JOIN services s ON t.service_id = s.service_id
                JOIN users u ON t.citizen_id = u.user_id
                JOIN users signer ON ds.signed_by = signer.user_id
                WHERE ds.is_active = 1
                ORDER BY ds.signature_date DESC
                LIMIT 100
            ";
    }
    
    $stmt = $db->prepare($sql);
    $stmt->execute();
    $results = $stmt->fetchAll();
    
    sendSuccess([
        'signatures' => $results,
        'action' => $action
    ]);
}

/**
 * إنشاء توقيع رقمي جديد
 */
function handleCreateSignature($user) {
    $input = json_decode(file_get_contents('php://input'), true);
    
    if (!$input) {
        sendError('بيانات غير صحيحة');
    }
    
    $action = $input['action'] ?? '';
    
    switch ($action) {
        case 'generate_code':
            return generateSignatureCode($user);
            
        case 'sign_transaction':
            return signTransaction($user, $input);
            
        default:
            sendError('إجراء غير صحيح');
    }
}

/**
 * إنشاء رمز توقيع جديد
 */
function generateSignatureCode($user) {
    $db = getDB();
    
    try {
        // إنشاء رمز فريد
        $uniqueCode = generateUniqueSignatureCode();
        
        // التأكد من عدم وجود الرمز مسبقاً
        $stmt = $db->prepare("SELECT code_id FROM signature_codes WHERE code_value = ?");
        $stmt->execute([$uniqueCode]);
        
        if ($stmt->fetch()) {
            // إعادة المحاولة برمز جديد
            $uniqueCode = generateUniqueSignatureCode();
        }
        
        // حفظ الرمز في قاعدة البيانات
        $stmt = $db->prepare("
            INSERT INTO signature_codes (code_value, created_by, created_at) 
            VALUES (?, ?, NOW())
        ");
        $stmt->execute([$uniqueCode, $user['user_id']]);
        
        $codeId = $db->lastInsertId();
        
        // تسجيل النشاط
        logActivity($user['user_id'], 'generate_signature_code', "إنشاء رمز توقيع جديد: $uniqueCode");
        
        sendSuccess([
            'code_id' => $codeId,
            'code_value' => $uniqueCode
        ], 'تم إنشاء رمز التوقيع بنجاح');
        
    } catch (Exception $e) {
        throw new Exception('حدث خطأ في إنشاء رمز التوقيع: ' . $e->getMessage());
    }
}

/**
 * توقيع معاملة رقمياً
 */
function signTransaction($user, $input) {
    // التحقق من صحة البيانات
    $rules = [
        'transaction_id' => [
            'required' => true,
            'label' => 'رقم المعاملة'
        ],
        'unique_code' => [
            'required' => true,
            'label' => 'الرقم الفريد للتوقيع',
            'min_length' => 10
        ]
    ];
    
    $errors = validateInput($input, $rules);
    
    if (!empty($errors)) {
        sendError(implode(', ', $errors));
    }
    
    $db = getDB();
    
    try {
        $db->beginTransaction();
        
        // التحقق من وجود المعاملة وحالتها
        $stmt = $db->prepare("
            SELECT * FROM transactions 
            WHERE transaction_id = ? AND status = 'approved'
        ");
        $stmt->execute([$input['transaction_id']]);
        $transaction = $stmt->fetch();
        
        if (!$transaction) {
            throw new Exception('المعاملة غير موجودة أو غير معتمدة');
        }
        
        // التحقق من عدم وجود توقيع رقمي مسبق
        $stmt = $db->prepare("
            SELECT signature_id FROM digital_signatures 
            WHERE transaction_id = ? AND is_active = 1
        ");
        $stmt->execute([$input['transaction_id']]);
        
        if ($stmt->fetch()) {
            throw new Exception('المعاملة موقعة رقمياً مسبقاً');
        }
        
        // التحقق من صحة الرمز الفريد
        $uniqueCode = strtoupper(trim($input['unique_code']));
        
        // إنشاء hash للتوقيع
        $signatureHash = hash('sha256', $transaction['transaction_id'] . $uniqueCode . $user['user_id'] . time());
        
        // إدراج التوقيع الرقمي
        $stmt = $db->prepare("
            INSERT INTO digital_signatures (
                transaction_id, 
                unique_code, 
                signed_by, 
                signature_notes, 
                signature_hash,
                signature_date
            ) VALUES (?, ?, ?, ?, ?, NOW())
        ");
        
        $stmt->execute([
            $input['transaction_id'],
            $uniqueCode,
            $user['user_id'],
            $input['signature_notes'] ?? null,
            $signatureHash
        ]);
        
        $signatureId = $db->lastInsertId();
        
        // تحديث حالة المعاملة
        $stmt = $db->prepare("
            UPDATE transactions 
            SET status = 'digitally_signed', last_updated = NOW() 
            WHERE transaction_id = ?
        ");
        $stmt->execute([$input['transaction_id']]);
        
        // إضافة سجل في تدفق العمل
        $stmt = $db->prepare("
            INSERT INTO workflow_log (transaction_id, user_id, action_description, action_date) 
            VALUES (?, ?, ?, NOW())
        ");
        $stmt->execute([
            $input['transaction_id'], 
            $user['user_id'], 
            "تم التوقيع الرقمي للمعاملة برمز: $uniqueCode"
        ]);
        
        // تحديث رمز التوقيع إذا كان من الرموز المُنشأة مسبقاً
        $stmt = $db->prepare("
            UPDATE signature_codes 
            SET is_used = 1, used_at = NOW(), used_for_transaction = ? 
            WHERE code_value = ?
        ");
        $stmt->execute([$input['transaction_id'], $uniqueCode]);
        
        $db->commit();
        
        // تسجيل النشاط
        logActivity($user['user_id'], 'digital_signature', "توقيع رقمي للمعاملة #{$input['transaction_id']} برمز: $uniqueCode");
        
        sendSuccess([
            'signature_id' => $signatureId,
            'unique_code' => $uniqueCode,
            'signature_hash' => $signatureHash
        ], 'تم التوقيع الرقمي للمعاملة بنجاح');
        
    } catch (Exception $e) {
        $db->rollBack();
        throw $e;
    }
}

/**
 * تحديث التوقيع الرقمي
 */
function handleUpdateSignature($user) {
    $input = json_decode(file_get_contents('php://input'), true);
    
    if (!$input || !isset($input['signature_id'])) {
        sendError('بيانات غير صحيحة');
    }
    
    $action = $input['action'] ?? '';
    
    switch ($action) {
        case 'deactivate':
            return deactivateSignature($user, $input['signature_id'], $input['reason'] ?? '');
            
        default:
            sendError('إجراء غير صحيح');
    }
}

/**
 * إلغاء تفعيل التوقيع الرقمي
 */
function deactivateSignature($user, $signatureId, $reason) {
    $db = getDB();
    
    try {
        $db->beginTransaction();
        
        // التحقق من وجود التوقيع
        $stmt = $db->prepare("
            SELECT ds.*, t.transaction_id 
            FROM digital_signatures ds
            JOIN transactions t ON ds.transaction_id = t.transaction_id
            WHERE ds.signature_id = ? AND ds.is_active = 1
        ");
        $stmt->execute([$signatureId]);
        $signature = $stmt->fetch();
        
        if (!signature) {
            throw new Exception('التوقيع الرقمي غير موجود أو غير نشط');
        }
        
        // إلغاء تفعيل التوقيع
        $stmt = $db->prepare("
            UPDATE digital_signatures 
            SET is_active = 0 
            WHERE signature_id = ?
        ");
        $stmt->execute([$signatureId]);
        
        // تحديث حالة المعاملة
        $stmt = $db->prepare("
            UPDATE transactions 
            SET status = 'approved', last_updated = NOW() 
            WHERE transaction_id = ?
        ");
        $stmt->execute([$signature['transaction_id']]);
        
        // إضافة سجل في تدفق العمل
        $stmt = $db->prepare("
            INSERT INTO workflow_log (transaction_id, user_id, action_description, action_date) 
            VALUES (?, ?, ?, NOW())
        ");
        $stmt->execute([
            $signature['transaction_id'], 
            $user['user_id'], 
            "تم إلغاء التوقيع الرقمي. السبب: $reason"
        ]);
        
        $db->commit();
        
        // تسجيل النشاط
        logActivity($user['user_id'], 'deactivate_signature', "إلغاء التوقيع الرقمي للمعاملة #{$signature['transaction_id']}");
        
        sendSuccess(null, 'تم إلغاء التوقيع الرقمي بنجاح');
        
    } catch (Exception $e) {
        $db->rollBack();
        throw $e;
    }
}

/**
 * إنشاء رمز توقيع فريد
 */
function generateUniqueSignatureCode() {
    $prefix = 'DS';
    $year = date('Y');
    $month = date('m');
    $random = strtoupper(substr(md5(uniqid(rand(), true)), 0, 8));
    
    return $prefix . '-' . $year . $month . '-' . $random;
}

/**
 * التحقق من صحة رمز التوقيع
 */
function verifySignatureCode($code, $transactionId) {
    $db = getDB();
    
    $stmt = $db->prepare("
        SELECT * FROM digital_signatures 
        WHERE unique_code = ? AND transaction_id = ? AND is_active = 1
    ");
    $stmt->execute([$code, $transactionId]);
    
    return $stmt->fetch() !== false;
}

/**
 * إحصائيات التوقيع الرقمي
 */
function getSignatureStatistics() {
    $db = getDB();
    
    // إجمالي التوقيعات النشطة
    $stmt = $db->prepare("SELECT COUNT(*) as total FROM digital_signatures WHERE is_active = 1");
    $stmt->execute();
    $totalSigned = $stmt->fetch()['total'];
    
    // المعاملات بانتظار التوقيع
    $stmt = $db->prepare("
        SELECT COUNT(*) as pending 
        FROM transactions t
        LEFT JOIN digital_signatures ds ON t.transaction_id = ds.transaction_id AND ds.is_active = 1
        WHERE t.status = 'approved' AND ds.signature_id IS NULL
    ");
    $stmt->execute();
    $pendingSignature = $stmt->fetch()['pending'];
    
    // رموز التوقيع النشطة
    $stmt = $db->prepare("SELECT COUNT(*) as active FROM signature_codes WHERE is_used = 0");
    $stmt->execute();
    $activeCodes = $stmt->fetch()['active'];
    
    // التوقيعات اليوم
    $stmt = $db->prepare("
        SELECT COUNT(*) as today 
        FROM digital_signatures 
        WHERE DATE(signature_date) = CURDATE() AND is_active = 1
    ");
    $stmt->execute();
    $todaySigned = $stmt->fetch()['today'];
    
    return [
        'total_signed' => $totalSigned,
        'pending_signature' => $pendingSignature,
        'active_codes' => $activeCodes,
        'today_signed' => $todaySigned
    ];
}

// إضافة endpoint للإحصائيات
if ($_SERVER['REQUEST_METHOD'] === 'GET' && isset($_GET['stats'])) {
    $user = Auth::requireRole(['admin', 'manager']);
    $stats = getSignatureStatistics();
    sendSuccess($stats);
}
?>
