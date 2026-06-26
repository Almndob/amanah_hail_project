<?php
/**
 * API إدارة المعاملات
 * Transactions Management API
 */

require_once 'config.php';
require_once 'jwt.php';

// إعداد CORS
setCORSHeaders();

try {
    $method = $_SERVER['REQUEST_METHOD'];
    $user = Auth::requireAuth();
    
    switch ($method) {
        case 'GET':
            handleGetTransactions($user);
            break;
            
        case 'POST':
            handleCreateTransaction($user);
            break;
            
        case 'PUT':
            handleUpdateTransaction($user);
            break;
            
        default:
            sendError('طريقة الطلب غير مدعومة', 405);
    }
    
} catch (Exception $e) {
    logError("Transactions API error: " . $e->getMessage());
    sendError($e->getMessage());
}

/**
 * جلب المعاملات
 */
function handleGetTransactions($user) {
    $db = getDB();
    
    // بناء الاستعلام حسب نوع المستخدم
    $whereClause = '';
    $params = [];
    
    if ($user['user_type'] === 'citizen') {
        $whereClause = 'WHERE t.citizen_id = ?';
        $params[] = $user['user_id'];
    } elseif ($user['user_type'] === 'auditor') {
        $whereClause = "WHERE t.status IN ('new', 'returned_to_citizen')";
    } elseif ($user['user_type'] === 'specialist') {
        // المختص يرى المعاملات الموجهة إليه
        $whereClause = "WHERE t.status = 'under_review_specialist'";
    } elseif ($user['user_type'] === 'manager') {
        $whereClause = "WHERE t.status = 'pending_manager_approval'";
    } else {
        // المدير العام يرى كل شيء
        $whereClause = '';
    }
    
    // إضافة فلاتر إضافية من المعاملات
    if (isset($_GET['status']) && !empty($_GET['status'])) {
        $status = $_GET['status'];
        if ($whereClause) {
            $whereClause .= " AND t.status = ?";
        } else {
            $whereClause = "WHERE t.status = ?";
        }
        $params[] = $status;
    }
    
    if (isset($_GET['service_id']) && !empty($_GET['service_id'])) {
        $serviceId = $_GET['service_id'];
        if ($whereClause) {
            $whereClause .= " AND t.service_id = ?";
        } else {
            $whereClause = "WHERE t.service_id = ?";
        }
        $params[] = $serviceId;
    }
    
    // الاستعلام الرئيسي
    $sql = "
        SELECT 
            t.*,
            s.service_name,
            u.full_name as citizen_name,
            u.national_id as citizen_national_id
        FROM transactions t
        JOIN services s ON t.service_id = s.service_id
        JOIN users u ON t.citizen_id = u.user_id
        $whereClause
        ORDER BY t.submission_date DESC
    ";
    
    // إضافة pagination
    $page = isset($_GET['page']) ? max(1, intval($_GET['page'])) : 1;
    $limit = isset($_GET['limit']) ? min(50, max(1, intval($_GET['limit']))) : 20;
    $offset = ($page - 1) * $limit;
    
    $sql .= " LIMIT $limit OFFSET $offset";
    
    $stmt = $db->prepare($sql);
    $stmt->execute($params);
    $transactions = $stmt->fetchAll();
    
    // حساب العدد الإجمالي
    $countSql = "
        SELECT COUNT(*) as total
        FROM transactions t
        JOIN services s ON t.service_id = s.service_id
        JOIN users u ON t.citizen_id = u.user_id
        $whereClause
    ";
    
    $countStmt = $db->prepare($countSql);
    $countStmt->execute($params);
    $total = $countStmt->fetch()['total'];
    
    sendSuccess([
        'transactions' => $transactions,
        'pagination' => [
            'page' => $page,
            'limit' => $limit,
            'total' => $total,
            'pages' => ceil($total / $limit)
        ]
    ]);
}

/**
 * إنشاء معاملة جديدة
 */
function handleCreateTransaction($user) {
    // فقط المواطنون يمكنهم إنشاء معاملات
    if ($user['user_type'] !== 'citizen') {
        sendError('غير مصرح لك بإنشاء معاملات', 403);
    }
    
    $input = json_decode(file_get_contents('php://input'), true);
    
    if (!$input) {
        sendError('بيانات غير صحيحة');
    }
    
    // التحقق من صحة البيانات
    $rules = [
        'service_id' => [
            'required' => true,
            'label' => 'نوع الخدمة'
        ]
    ];
    
    $errors = validateInput($input, $rules);
    
    if (!empty($errors)) {
        sendError(implode(', ', $errors));
    }
    
    $db = getDB();
    
    // التحقق من وجود الخدمة
    $stmt = $db->prepare("SELECT service_id FROM services WHERE service_id = ?");
    $stmt->execute([$input['service_id']]);
    
    if (!$stmt->fetch()) {
        sendError('الخدمة المطلوبة غير موجودة');
    }
    
    try {
        $db->beginTransaction();
        
        // إنشاء المعاملة
        $stmt = $db->prepare("
            INSERT INTO transactions (citizen_id, service_id, status, submission_date) 
            VALUES (?, ?, 'new', NOW())
        ");
        $stmt->execute([$user['user_id'], $input['service_id']]);
        
        $transactionId = $db->lastInsertId();
        
        // حفظ تفاصيل المعاملة
        if (isset($input['details']) && is_array($input['details'])) {
            $detailStmt = $db->prepare("
                INSERT INTO transaction_details (transaction_id, field_name, field_value) 
                VALUES (?, ?, ?)
            ");
            
            foreach ($input['details'] as $fieldName => $fieldValue) {
                $detailStmt->execute([$transactionId, $fieldName, $fieldValue]);
            }
        }
        
        // تسجيل في سجل تدفق العمل
        $logStmt = $db->prepare("
            INSERT INTO workflow_log (transaction_id, user_id, action_description, action_date) 
            VALUES (?, ?, 'تم تقديم الطلب بواسطة المواطن', NOW())
        ");
        $logStmt->execute([$transactionId, $user['user_id']]);
        
        $db->commit();
        
        // تسجيل النشاط
        logActivity($user['user_id'], 'create_transaction', "إنشاء معاملة جديدة رقم $transactionId");
        
        sendSuccess([
            'transaction_id' => $transactionId
        ], 'تم تقديم الطلب بنجاح');
        
    } catch (Exception $e) {
        $db->rollBack();
        throw $e;
    }
}

/**
 * تحديث حالة المعاملة
 */
function handleUpdateTransaction($user) {
    // فقط الموظفون يمكنهم تحديث المعاملات
    if ($user['user_type'] === 'citizen') {
        sendError('غير مصرح لك بتحديث المعاملات', 403);
    }
    
    $input = json_decode(file_get_contents('php://input'), true);
    
    if (!$input || !isset($input['transaction_id'])) {
        sendError('بيانات غير صحيحة');
    }
    
    $transactionId = $input['transaction_id'];
    $action = $input['action'] ?? '';
    $notes = $input['notes'] ?? '';
    
    $db = getDB();
    
    // جلب المعاملة الحالية
    $stmt = $db->prepare("
        SELECT * FROM transactions 
        WHERE transaction_id = ?
    ");
    $stmt->execute([$transactionId]);
    $transaction = $stmt->fetch();
    
    if (!$transaction) {
        sendError('المعاملة غير موجودة');
    }
    
    // تحديد الحالة الجديدة والإجراء حسب نوع المستخدم والإجراء
    $newStatus = null;
    $actionDescription = '';
    
    switch ($user['user_type']) {
        case 'auditor':
            if ($action === 'forward') {
                $newStatus = 'under_review_specialist';
                $actionDescription = 'تم توجيه الطلب للمراجعة الفنية';
            } elseif ($action === 'return') {
                $newStatus = 'returned_to_citizen';
                $actionDescription = 'تم إعادة الطلب للمواطن للتعديل';
            }
            break;
            
        case 'specialist':
            if ($action === 'recommend_approve') {
                $newStatus = 'pending_manager_approval';
                $actionDescription = 'تم رفع توصية بالاعتماد للمدير';
            } elseif ($action === 'recommend_reject') {
                $newStatus = 'pending_manager_approval';
                $actionDescription = 'تم رفع توصية بالرفض للمدير';
            } elseif ($action === 'return_to_citizen') {
                $newStatus = 'returned_to_citizen';
                $actionDescription = 'تم إعادة الطلب للمواطن لمعلومات إضافية';
            }
            break;
            
        case 'manager':
            if ($action === 'approve') {
                $newStatus = 'approved';
                $actionDescription = 'تم اعتماد الطلب نهائياً';
            } elseif ($action === 'reject') {
                $newStatus = 'rejected';
                $actionDescription = 'تم رفض الطلب نهائياً';
            } elseif ($action === 'return_to_specialist') {
                $newStatus = 'under_review_specialist';
                $actionDescription = 'تم إعادة الطلب للمختص';
            }
            break;
    }
    
    if (!$newStatus) {
        sendError('إجراء غير صحيح');
    }
    
    try {
        $db->beginTransaction();
        
        // تحديث حالة المعاملة
        $stmt = $db->prepare("
            UPDATE transactions 
            SET status = ?, last_updated = NOW() 
            WHERE transaction_id = ?
        ");
        $stmt->execute([$newStatus, $transactionId]);
        
        // إضافة سجل في تدفق العمل
        $logStmt = $db->prepare("
            INSERT INTO workflow_log (transaction_id, user_id, action_description, action_date) 
            VALUES (?, ?, ?, NOW())
        ");
        $logStmt->execute([$transactionId, $user['user_id'], $actionDescription]);
        
        // إضافة ملاحظة إذا وجدت
        if (!empty($notes)) {
            $noteStmt = $db->prepare("
                INSERT INTO notes (transaction_id, sender_id, recipient_id, note_text, created_at) 
                VALUES (?, ?, ?, ?, NOW())
            ");
            // تحديد المستلم حسب الحالة الجديدة
            $recipientId = $transaction['citizen_id']; // افتراضياً للمواطن
            $noteStmt->execute([$transactionId, $user['user_id'], $recipientId, $notes]);
        }
        
        $db->commit();
        
        // تسجيل النشاط
        logActivity($user['user_id'], 'update_transaction', "تحديث المعاملة رقم $transactionId: $actionDescription");
        
        sendSuccess(null, 'تم تحديث المعاملة بنجاح');
        
    } catch (Exception $e) {
        $db->rollBack();
        throw $e;
    }
}
?>
