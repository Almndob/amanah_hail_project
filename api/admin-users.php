<?php
/**
 * API إدارة المستخدمين للمدير
 * Admin Users Management API
 */

require_once 'config.php';
require_once 'jwt.php';

// إعداد CORS
setCORSHeaders();

try {
    $method = $_SERVER['REQUEST_METHOD'];
    $user = Auth::requireRole(['admin']);
    
    switch ($method) {
        case 'GET':
            handleGetUsers($user);
            break;
            
        case 'POST':
            handleCreateUser($user);
            break;
            
        case 'PUT':
            handleUpdateUser($user);
            break;
            
        case 'DELETE':
            handleDeleteUser($user);
            break;
            
        default:
            sendError('طريقة الطلب غير مدعومة', 405);
    }
    
} catch (Exception $e) {
    logError("Admin Users API error: " . $e->getMessage());
    sendError($e->getMessage());
}

/**
 * جلب المستخدمين
 */
function handleGetUsers($user) {
    $db = getDB();
    
    $page = isset($_GET['page']) ? (int)$_GET['page'] : 1;
    $limit = isset($_GET['limit']) ? (int)$_GET['limit'] : 20;
    $offset = ($page - 1) * $limit;
    
    $search = $_GET['search'] ?? '';
    $userType = $_GET['user_type'] ?? '';
    $status = $_GET['status'] ?? '';
    
    // بناء الاستعلام
    $whereConditions = [];
    $params = [];
    
    if (!empty($search)) {
        $whereConditions[] = "(full_name LIKE ? OR national_id LIKE ? OR email LIKE ?)";
        $searchTerm = "%$search%";
        $params[] = $searchTerm;
        $params[] = $searchTerm;
        $params[] = $searchTerm;
    }
    
    if (!empty($userType)) {
        $whereConditions[] = "user_type = ?";
        $params[] = $userType;
    }
    
    if (!empty($status)) {
        if ($status === 'active') {
            $whereConditions[] = "is_blocked = 0";
        } elseif ($status === 'blocked') {
            $whereConditions[] = "is_blocked = 1";
        }
    }
    
    $whereClause = !empty($whereConditions) ? 'WHERE ' . implode(' AND ', $whereConditions) : '';
    
    // جلب المستخدمين
    $sql = "
        SELECT 
            user_id,
            national_id,
            full_name,
            email,
            phone_number,
            user_type,
            is_blocked,
            created_at,
            last_login
        FROM users 
        $whereClause
        ORDER BY created_at DESC
        LIMIT $limit OFFSET $offset
    ";
    
    $stmt = $db->prepare($sql);
    $stmt->execute($params);
    $users = $stmt->fetchAll();
    
    // عدد المستخدمين الإجمالي
    $countSql = "SELECT COUNT(*) as total FROM users $whereClause";
    $countStmt = $db->prepare($countSql);
    $countStmt->execute($params);
    $totalUsers = $countStmt->fetch()['total'];
    
    // إحصائيات إضافية
    $stats = getUsersStatistics();
    
    sendSuccess([
        'users' => $users,
        'pagination' => [
            'current_page' => $page,
            'total_pages' => ceil($totalUsers / $limit),
            'total_users' => $totalUsers,
            'per_page' => $limit
        ],
        'statistics' => $stats
    ]);
}

/**
 * إنشاء مستخدم جديد
 */
function handleCreateUser($user) {
    $input = json_decode(file_get_contents('php://input'), true);
    
    if (!$input) {
        sendError('بيانات غير صحيحة');
    }
    
    // التحقق من صحة البيانات
    $rules = [
        'national_id' => [
            'required' => true,
            'label' => 'رقم الهوية الوطنية',
            'min_length' => 10,
            'max_length' => 10,
            'pattern' => '/^[0-9]{10}$/'
        ],
        'full_name' => [
            'required' => true,
            'label' => 'الاسم الكامل',
            'min_length' => 3,
            'max_length' => 100
        ],
        'email' => [
            'required' => true,
            'label' => 'البريد الإلكتروني',
            'email' => true
        ],
        'phone_number' => [
            'required' => true,
            'label' => 'رقم الجوال',
            'pattern' => '/^(05)[0-9]{8}$/'
        ],
        'user_type' => [
            'required' => true,
            'label' => 'نوع المستخدم',
            'in' => ['auditor', 'specialist', 'manager', 'admin']
        ],
        'password' => [
            'required' => true,
            'label' => 'كلمة المرور',
            'min_length' => 8
        ]
    ];
    
    $errors = validateInput($input, $rules);
    
    if (!empty($errors)) {
        sendError(implode(', ', $errors));
    }
    
    $db = getDB();
    
    try {
        $db->beginTransaction();
        
        // التحقق من عدم وجود المستخدم مسبقاً
        $stmt = $db->prepare("SELECT user_id FROM users WHERE national_id = ? OR email = ?");
        $stmt->execute([$input['national_id'], $input['email']]);
        
        if ($stmt->fetch()) {
            throw new Exception('المستخدم موجود مسبقاً برقم الهوية أو البريد الإلكتروني');
        }
        
        // تشفير كلمة المرور
        $hashedPassword = password_hash($input['password'], PASSWORD_DEFAULT);
        
        // إدراج المستخدم الجديد
        $stmt = $db->prepare("
            INSERT INTO users (
                national_id, 
                full_name, 
                email, 
                phone_number, 
                user_type, 
                password_hash,
                created_at
            ) VALUES (?, ?, ?, ?, ?, ?, NOW())
        ");
        
        $stmt->execute([
            $input['national_id'],
            $input['full_name'],
            $input['email'],
            $input['phone_number'],
            $input['user_type'],
            $hashedPassword
        ]);
        
        $newUserId = $db->lastInsertId();
        
        $db->commit();
        
        // تسجيل النشاط
        logActivity($user['user_id'], 'create_user', "إنشاء مستخدم جديد: {$input['full_name']} ({$input['national_id']})");
        
        sendSuccess([
            'user_id' => $newUserId,
            'message' => 'تم إنشاء المستخدم بنجاح'
        ], 'تم إنشاء المستخدم بنجاح');
        
    } catch (Exception $e) {
        $db->rollBack();
        throw $e;
    }
}

/**
 * تحديث المستخدم
 */
function handleUpdateUser($user) {
    $input = json_decode(file_get_contents('php://input'), true);
    
    if (!$input || !isset($input['user_id'])) {
        sendError('بيانات غير صحيحة');
    }
    
    $action = $input['action'] ?? 'update';
    
    switch ($action) {
        case 'update':
            return updateUserInfo($user, $input);
            
        case 'block':
            return blockUser($user, $input['user_id'], $input['reason'] ?? '');
            
        case 'unblock':
            return unblockUser($user, $input['user_id']);
            
        case 'reset_password':
            return resetUserPassword($user, $input['user_id'], $input['new_password'] ?? '');
            
        default:
            sendError('إجراء غير صحيح');
    }
}

/**
 * تحديث معلومات المستخدم
 */
function updateUserInfo($admin, $input) {
    // التحقق من صحة البيانات
    $rules = [
        'user_id' => [
            'required' => true,
            'label' => 'معرف المستخدم'
        ],
        'full_name' => [
            'required' => true,
            'label' => 'الاسم الكامل',
            'min_length' => 3,
            'max_length' => 100
        ],
        'email' => [
            'required' => true,
            'label' => 'البريد الإلكتروني',
            'email' => true
        ],
        'phone_number' => [
            'required' => true,
            'label' => 'رقم الجوال',
            'pattern' => '/^(05)[0-9]{8}$/'
        ]
    ];
    
    $errors = validateInput($input, $rules);
    
    if (!empty($errors)) {
        sendError(implode(', ', $errors));
    }
    
    $db = getDB();
    
    try {
        // التحقق من وجود المستخدم
        $stmt = $db->prepare("SELECT * FROM users WHERE user_id = ?");
        $stmt->execute([$input['user_id']]);
        $existingUser = $stmt->fetch();
        
        if (!$existingUser) {
            throw new Exception('المستخدم غير موجود');
        }
        
        // التحقق من عدم تضارب البريد الإلكتروني
        $stmt = $db->prepare("SELECT user_id FROM users WHERE email = ? AND user_id != ?");
        $stmt->execute([$input['email'], $input['user_id']]);
        
        if ($stmt->fetch()) {
            throw new Exception('البريد الإلكتروني مستخدم من قبل مستخدم آخر');
        }
        
        // تحديث المعلومات
        $stmt = $db->prepare("
            UPDATE users 
            SET full_name = ?, email = ?, phone_number = ?
            WHERE user_id = ?
        ");
        
        $stmt->execute([
            $input['full_name'],
            $input['email'],
            $input['phone_number'],
            $input['user_id']
        ]);
        
        // تسجيل النشاط
        logActivity($admin['user_id'], 'update_user', "تحديث معلومات المستخدم: {$existingUser['full_name']}");
        
        sendSuccess(null, 'تم تحديث معلومات المستخدم بنجاح');
        
    } catch (Exception $e) {
        throw $e;
    }
}

/**
 * حظر المستخدم
 */
function blockUser($admin, $userId, $reason) {
    $db = getDB();
    
    try {
        // التحقق من وجود المستخدم
        $stmt = $db->prepare("SELECT * FROM users WHERE user_id = ?");
        $stmt->execute([$userId]);
        $user = $stmt->fetch();
        
        if (!$user) {
            throw new Exception('المستخدم غير موجود');
        }
        
        if ($user['is_blocked']) {
            throw new Exception('المستخدم محظور مسبقاً');
        }
        
        // حظر المستخدم
        $stmt = $db->prepare("UPDATE users SET is_blocked = 1 WHERE user_id = ?");
        $stmt->execute([$userId]);
        
        // تسجيل النشاط
        logActivity($admin['user_id'], 'block_user', "حظر المستخدم: {$user['full_name']}. السبب: $reason");
        
        sendSuccess(null, 'تم حظر المستخدم بنجاح');
        
    } catch (Exception $e) {
        throw $e;
    }
}

/**
 * إلغاء حظر المستخدم
 */
function unblockUser($admin, $userId) {
    $db = getDB();
    
    try {
        // التحقق من وجود المستخدم
        $stmt = $db->prepare("SELECT * FROM users WHERE user_id = ?");
        $stmt->execute([$userId]);
        $user = $stmt->fetch();
        
        if (!$user) {
            throw new Exception('المستخدم غير موجود');
        }
        
        if (!$user['is_blocked']) {
            throw new Exception('المستخدم غير محظور');
        }
        
        // إلغاء حظر المستخدم
        $stmt = $db->prepare("UPDATE users SET is_blocked = 0 WHERE user_id = ?");
        $stmt->execute([$userId]);
        
        // تسجيل النشاط
        logActivity($admin['user_id'], 'unblock_user', "إلغاء حظر المستخدم: {$user['full_name']}");
        
        sendSuccess(null, 'تم إلغاء حظر المستخدم بنجاح');
        
    } catch (Exception $e) {
        throw $e;
    }
}

/**
 * إعادة تعيين كلمة مرور المستخدم
 */
function resetUserPassword($admin, $userId, $newPassword) {
    if (empty($newPassword) || strlen($newPassword) < 8) {
        sendError('كلمة المرور يجب أن تكون 8 أحرف على الأقل');
    }
    
    $db = getDB();
    
    try {
        // التحقق من وجود المستخدم
        $stmt = $db->prepare("SELECT * FROM users WHERE user_id = ?");
        $stmt->execute([$userId]);
        $user = $stmt->fetch();
        
        if (!$user) {
            throw new Exception('المستخدم غير موجود');
        }
        
        // تشفير كلمة المرور الجديدة
        $hashedPassword = password_hash($newPassword, PASSWORD_DEFAULT);
        
        // تحديث كلمة المرور
        $stmt = $db->prepare("UPDATE users SET password_hash = ? WHERE user_id = ?");
        $stmt->execute([$hashedPassword, $userId]);
        
        // تسجيل النشاط
        logActivity($admin['user_id'], 'reset_password', "إعادة تعيين كلمة مرور المستخدم: {$user['full_name']}");
        
        sendSuccess(null, 'تم إعادة تعيين كلمة المرور بنجاح');
        
    } catch (Exception $e) {
        throw $e;
    }
}

/**
 * حذف المستخدم
 */
function handleDeleteUser($user) {
    $userId = $_GET['user_id'] ?? null;
    
    if (!$userId) {
        sendError('معرف المستخدم مطلوب');
    }
    
    $db = getDB();
    
    try {
        $db->beginTransaction();
        
        // التحقق من وجود المستخدم
        $stmt = $db->prepare("SELECT * FROM users WHERE user_id = ?");
        $stmt->execute([$userId]);
        $targetUser = $stmt->fetch();
        
        if (!$targetUser) {
            throw new Exception('المستخدم غير موجود');
        }
        
        // التحقق من عدم وجود معاملات مرتبطة
        $stmt = $db->prepare("SELECT COUNT(*) as count FROM transactions WHERE citizen_id = ?");
        $stmt->execute([$userId]);
        $transactionCount = $stmt->fetch()['count'];
        
        if ($transactionCount > 0) {
            throw new Exception('لا يمكن حذف المستخدم لوجود معاملات مرتبطة به');
        }
        
        // حذف المستخدم
        $stmt = $db->prepare("DELETE FROM users WHERE user_id = ?");
        $stmt->execute([$userId]);
        
        $db->commit();
        
        // تسجيل النشاط
        logActivity($user['user_id'], 'delete_user', "حذف المستخدم: {$targetUser['full_name']} ({$targetUser['national_id']})");
        
        sendSuccess(null, 'تم حذف المستخدم بنجاح');
        
    } catch (Exception $e) {
        $db->rollBack();
        throw $e;
    }
}

/**
 * إحصائيات المستخدمين
 */
function getUsersStatistics() {
    $db = getDB();
    
    // إجمالي المستخدمين
    $stmt = $db->prepare("SELECT COUNT(*) as total FROM users");
    $stmt->execute();
    $totalUsers = $stmt->fetch()['total'];
    
    // المستخدمين النشطين
    $stmt = $db->prepare("SELECT COUNT(*) as active FROM users WHERE is_blocked = 0");
    $stmt->execute();
    $activeUsers = $stmt->fetch()['active'];
    
    // المستخدمين المحظورين
    $stmt = $db->prepare("SELECT COUNT(*) as blocked FROM users WHERE is_blocked = 1");
    $stmt->execute();
    $blockedUsers = $stmt->fetch()['blocked'];
    
    // المستخدمين حسب النوع
    $stmt = $db->prepare("
        SELECT user_type, COUNT(*) as count 
        FROM users 
        GROUP BY user_type
    ");
    $stmt->execute();
    $usersByType = $stmt->fetchAll();
    
    // المستخدمين الجدد هذا الأسبوع
    $stmt = $db->prepare("
        SELECT COUNT(*) as new_this_week 
        FROM users 
        WHERE created_at >= DATE_SUB(NOW(), INTERVAL 1 WEEK)
    ");
    $stmt->execute();
    $newThisWeek = $stmt->fetch()['new_this_week'];
    
    return [
        'total_users' => $totalUsers,
        'active_users' => $activeUsers,
        'blocked_users' => $blockedUsers,
        'users_by_type' => $usersByType,
        'new_this_week' => $newThisWeek
    ];
}

// إضافة endpoint للإحصائيات
if ($_SERVER['REQUEST_METHOD'] === 'GET' && isset($_GET['stats'])) {
    $user = Auth::requireRole(['admin']);
    $stats = getUsersStatistics();
    sendSuccess($stats);
}
?>
