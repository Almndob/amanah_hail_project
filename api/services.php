<?php
/**
 * API إدارة الخدمات
 * Services Management API
 */

require_once 'config.php';
require_once 'jwt.php';

// إعداد CORS
setCORSHeaders();

try {
    $method = $_SERVER['REQUEST_METHOD'];
    
    switch ($method) {
        case 'GET':
            handleGetServices();
            break;
            
        case 'POST':
            $user = Auth::requireRole(['admin']);
            handleCreateService($user);
            break;
            
        case 'PUT':
            $user = Auth::requireRole(['admin']);
            handleUpdateService($user);
            break;
            
        case 'DELETE':
            $user = Auth::requireRole(['admin']);
            handleDeleteService($user);
            break;
            
        default:
            sendError('طريقة الطلب غير مدعومة', 405);
    }
    
} catch (Exception $e) {
    logError("Services API error: " . $e->getMessage());
    sendError($e->getMessage());
}

/**
 * جلب قائمة الخدمات
 */
function handleGetServices() {
    $db = getDB();
    
    $sql = "
        SELECT 
            s.*,
            COUNT(t.transaction_id) as total_transactions
        FROM services s
        LEFT JOIN transactions t ON s.service_id = t.service_id
        GROUP BY s.service_id
        ORDER BY s.service_name
    ";
    
    $stmt = $db->prepare($sql);
    $stmt->execute();
    $services = $stmt->fetchAll();
    
    sendSuccess([
        'services' => $services
    ]);
}

/**
 * إنشاء خدمة جديدة
 */
function handleCreateService($user) {
    $input = json_decode(file_get_contents('php://input'), true);
    
    if (!$input) {
        sendError('بيانات غير صحيحة');
    }
    
    // التحقق من صحة البيانات
    $rules = [
        'service_name' => [
            'required' => true,
            'label' => 'اسم الخدمة',
            'min_length' => 3,
            'max_length' => 255
        ],
        'service_description' => [
            'required' => false,
            'label' => 'وصف الخدمة',
            'max_length' => 1000
        ]
    ];
    
    $errors = validateInput($input, $rules);
    
    if (!empty($errors)) {
        sendError(implode(', ', $errors));
    }
    
    $db = getDB();
    
    try {
        $stmt = $db->prepare("
            INSERT INTO services (service_name, service_description, created_at) 
            VALUES (?, ?, NOW())
        ");
        $stmt->execute([
            $input['service_name'],
            $input['service_description'] ?? null
        ]);
        
        $serviceId = $db->lastInsertId();
        
        // تسجيل النشاط
        logActivity($user['user_id'], 'create_service', "إنشاء خدمة جديدة: {$input['service_name']}");
        
        sendSuccess([
            'service_id' => $serviceId
        ], 'تم إنشاء الخدمة بنجاح');
        
    } catch (PDOException $e) {
        if ($e->getCode() == 23000) { // Duplicate entry
            sendError('اسم الخدمة موجود مسبقاً');
        }
        throw $e;
    }
}

/**
 * تحديث خدمة
 */
function handleUpdateService($user) {
    $input = json_decode(file_get_contents('php://input'), true);
    
    if (!$input || !isset($input['service_id'])) {
        sendError('بيانات غير صحيحة');
    }
    
    $serviceId = $input['service_id'];
    
    // التحقق من صحة البيانات
    $rules = [
        'service_name' => [
            'required' => true,
            'label' => 'اسم الخدمة',
            'min_length' => 3,
            'max_length' => 255
        ],
        'service_description' => [
            'required' => false,
            'label' => 'وصف الخدمة',
            'max_length' => 1000
        ]
    ];
    
    $errors = validateInput($input, $rules);
    
    if (!empty($errors)) {
        sendError(implode(', ', $errors));
    }
    
    $db = getDB();
    
    // التحقق من وجود الخدمة
    $stmt = $db->prepare("SELECT service_id FROM services WHERE service_id = ?");
    $stmt->execute([$serviceId]);
    
    if (!$stmt->fetch()) {
        sendError('الخدمة غير موجودة');
    }
    
    try {
        $stmt = $db->prepare("
            UPDATE services 
            SET service_name = ?, service_description = ?, updated_at = NOW() 
            WHERE service_id = ?
        ");
        $stmt->execute([
            $input['service_name'],
            $input['service_description'] ?? null,
            $serviceId
        ]);
        
        // تسجيل النشاط
        logActivity($user['user_id'], 'update_service', "تحديث الخدمة رقم $serviceId");
        
        sendSuccess(null, 'تم تحديث الخدمة بنجاح');
        
    } catch (PDOException $e) {
        if ($e->getCode() == 23000) { // Duplicate entry
            sendError('اسم الخدمة موجود مسبقاً');
        }
        throw $e;
    }
}

/**
 * حذف خدمة
 */
function handleDeleteService($user) {
    if (!isset($_GET['service_id'])) {
        sendError('معرف الخدمة مطلوب');
    }
    
    $serviceId = $_GET['service_id'];
    $db = getDB();
    
    // التحقق من وجود معاملات مرتبطة بالخدمة
    $stmt = $db->prepare("SELECT COUNT(*) as count FROM transactions WHERE service_id = ?");
    $stmt->execute([$serviceId]);
    $count = $stmt->fetch()['count'];
    
    if ($count > 0) {
        sendError('لا يمكن حذف الخدمة لوجود معاملات مرتبطة بها');
    }
    
    // حذف الخدمة
    $stmt = $db->prepare("DELETE FROM services WHERE service_id = ?");
    $result = $stmt->execute([$serviceId]);
    
    if ($stmt->rowCount() === 0) {
        sendError('الخدمة غير موجودة');
    }
    
    // تسجيل النشاط
    logActivity($user['user_id'], 'delete_service', "حذف الخدمة رقم $serviceId");
    
    sendSuccess(null, 'تم حذف الخدمة بنجاح');
}
?>
