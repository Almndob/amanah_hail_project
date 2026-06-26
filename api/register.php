<?php
/**
 * API التسجيل للمواطنين
 * Citizen Registration API Endpoint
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
        'national_id' => [
            'required' => true,
            'label' => 'رقم الهوية الوطنية',
            'pattern' => '/^[12]\d{9}$/'
        ],
        'full_name' => [
            'required' => true,
            'label' => 'الاسم الكامل',
            'min_length' => 3,
            'max_length' => 255
        ],
        'phone_number' => [
            'required' => true,
            'label' => 'رقم الجوال',
            'pattern' => '/^(05|5)\d{8}$/'
        ],
        'email' => [
            'required' => false,
            'label' => 'البريد الإلكتروني',
            'email' => true
        ],
        'password' => [
            'required' => true,
            'label' => 'كلمة المرور',
            'min_length' => PASSWORD_MIN_LENGTH
        ],
        'confirm_password' => [
            'required' => true,
            'label' => 'تأكيد كلمة المرور'
        ]
    ];
    
    $errors = validateInput($input, $rules);
    
    // التحقق من تطابق كلمة المرور
    if ($input['password'] !== $input['confirm_password']) {
        $errors[] = 'كلمة المرور وتأكيد كلمة المرور غير متطابقتان';
    }
    
    // التحقق من الموافقة على الشروط
    if (!isset($input['agree_terms']) || !$input['agree_terms']) {
        $errors[] = 'يجب الموافقة على الشروط والأحكام';
    }
    
    if (!empty($errors)) {
        sendError(implode(', ', $errors));
    }
    
    // تنظيف رقم الجوال
    $input['phone_number'] = preg_replace('/\D/', '', $input['phone_number']);
    if (strlen($input['phone_number']) === 9) {
        $input['phone_number'] = '0' . $input['phone_number'];
    }
    
    // محاولة التسجيل
    $userId = Auth::register($input);
    
    // إرسال الاستجابة الناجحة
    sendSuccess([
        'user_id' => $userId
    ], 'تم إنشاء الحساب بنجاح. يمكنك الآن تسجيل الدخول');
    
} catch (Exception $e) {
    logError("Registration error: " . $e->getMessage(), [
        'national_id' => $input['national_id'] ?? 'unknown',
        'ip' => $_SERVER['REMOTE_ADDR'] ?? 'unknown'
    ]);
    
    // رسائل خطأ مخصصة
    $message = $e->getMessage();
    if (strpos($message, 'Duplicate entry') !== false) {
        if (strpos($message, 'national_id') !== false) {
            $message = 'رقم الهوية الوطنية مسجل مسبقاً';
        } elseif (strpos($message, 'email') !== false) {
            $message = 'البريد الإلكتروني مسجل مسبقاً';
        } else {
            $message = 'المستخدم موجود مسبقاً';
        }
    }
    
    sendError($message);
}
?>
