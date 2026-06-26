<?php
/**
 * API تسجيل الدخول
 * Login API Endpoint
 */

require_once 'config.php';
require_once 'jwt.php';

// إعداد CORS
setCORSHeaders();

// التحقق من طريقة الطلب
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    sendError('طريقة الطلب غير مدعومة', 405);
}

try {
    // قراءة البيانات المرسلة
    $input = json_decode(file_get_contents('php://input'), true);
    
    if (!$input) {
        sendError('بيانات غير صحيحة');
    }
    
    // التحقق من صحة البيانات المدخلة
    $rules = [
        'identifier' => [
            'required' => true,
            'label' => 'رقم الهوية أو اسم المستخدم',
            'min_length' => 3
        ],
        'password' => [
            'required' => true,
            'label' => 'كلمة المرور',
            'min_length' => 6
        ]
    ];
    
    $errors = validateInput($input, $rules);
    
    if (!empty($errors)) {
        sendError(implode(', ', $errors));
    }
    
    // محاولة تسجيل الدخول
    $result = Auth::login($input['identifier'], $input['password']);
    
    // إرسال الاستجابة الناجحة
    sendSuccess([
        'token' => $result['token'],
        'user' => $result['user']
    ], 'تم تسجيل الدخول بنجاح');
    
} catch (Exception $e) {
    logError("Login error: " . $e->getMessage(), [
        'identifier' => $input['identifier'] ?? 'unknown',
        'ip' => $_SERVER['REMOTE_ADDR'] ?? 'unknown'
    ]);
    
    sendError($e->getMessage());
}
?>
