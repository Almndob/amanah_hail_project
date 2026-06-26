<?php
/**
 * إعدادات قاعدة البيانات والتطبيق
 * Database and Application Configuration
 */

// إعدادات قاعدة البيانات
define('DB_HOST', 'localhost');
define('DB_NAME', 'amanah_hail');
define('DB_USER', 'root');
define('DB_PASS', '');
define('DB_CHARSET', 'utf8mb4');

// إعدادات JWT
define('JWT_SECRET', 'amanah_hail_secret_key_2025'); // يجب تغييرها في الإنتاج
define('JWT_ALGORITHM', 'HS256');
define('JWT_EXPIRATION', 86400); // 24 ساعة

// إعدادات التطبيق
define('APP_NAME', 'أمانة حائل بلا ورق');
define('APP_VERSION', '1.0.0');
define('UPLOAD_PATH', '../uploads/');
define('MAX_FILE_SIZE', 10 * 1024 * 1024); // 10 MB

// إعدادات CORS
define('ALLOWED_ORIGINS', ['http://localhost', 'http://127.0.0.1']);

// إعدادات الأمان
define('PASSWORD_MIN_LENGTH', 8);
define('MAX_LOGIN_ATTEMPTS', 5);
define('LOGIN_LOCKOUT_TIME', 900); // 15 دقيقة

/**
 * اتصال قاعدة البيانات
 */
class Database {
    private static $instance = null;
    private $connection;
    
    private function __construct() {
        try {
            $dsn = "mysql:host=" . DB_HOST . ";dbname=" . DB_NAME . ";charset=" . DB_CHARSET;
            $options = [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
            ];
            
            $this->connection = new PDO($dsn, DB_USER, DB_PASS, $options);
        } catch (PDOException $e) {
            error_log("Database connection error: " . $e->getMessage());
            throw new Exception("فشل في الاتصال بقاعدة البيانات");
        }
    }
    
    public static function getInstance() {
        if (self::$instance === null) {
            self::$instance = new self();
        }
        return self::$instance;
    }
    
    public function getConnection() {
        return $this->connection;
    }
}

/**
 * دالة مساعدة للحصول على اتصال قاعدة البيانات
 */
function getDB() {
    return Database::getInstance()->getConnection();
}

/**
 * إعداد CORS Headers
 */
function setCORSHeaders() {
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    
    if (in_array($origin, ALLOWED_ORIGINS)) {
        header("Access-Control-Allow-Origin: $origin");
    }
    
    header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
    header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
    header("Access-Control-Allow-Credentials: true");
    
    // Handle preflight requests
    if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
        http_response_code(200);
        exit();
    }
}

/**
 * إرسال استجابة JSON
 */
function sendResponse($data, $status = 200) {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit();
}

/**
 * إرسال رسالة خطأ
 */
function sendError($message, $status = 400, $code = null) {
    $response = [
        'success' => false,
        'message' => $message
    ];
    
    if ($code) {
        $response['code'] = $code;
    }
    
    sendResponse($response, $status);
}

/**
 * إرسال رسالة نجاح
 */
function sendSuccess($data = null, $message = null) {
    $response = ['success' => true];
    
    if ($message) {
        $response['message'] = $message;
    }
    
    if ($data) {
        $response = array_merge($response, $data);
    }
    
    sendResponse($response);
}

/**
 * التحقق من صحة البيانات المدخلة
 */
function validateInput($data, $rules) {
    $errors = [];
    
    foreach ($rules as $field => $rule) {
        $value = $data[$field] ?? null;
        
        // Required validation
        if (isset($rule['required']) && $rule['required'] && empty($value)) {
            $errors[] = "حقل {$rule['label']} مطلوب";
            continue;
        }
        
        // Skip other validations if field is empty and not required
        if (empty($value)) {
            continue;
        }
        
        // Min length validation
        if (isset($rule['min_length']) && strlen($value) < $rule['min_length']) {
            $errors[] = "حقل {$rule['label']} يجب أن يكون {$rule['min_length']} أحرف على الأقل";
        }
        
        // Max length validation
        if (isset($rule['max_length']) && strlen($value) > $rule['max_length']) {
            $errors[] = "حقل {$rule['label']} يجب أن يكون {$rule['max_length']} أحرف كحد أقصى";
        }
        
        // Pattern validation
        if (isset($rule['pattern']) && !preg_match($rule['pattern'], $value)) {
            $errors[] = "حقل {$rule['label']} غير صحيح";
        }
        
        // Email validation
        if (isset($rule['email']) && $rule['email'] && !filter_var($value, FILTER_VALIDATE_EMAIL)) {
            $errors[] = "حقل {$rule['label']} يجب أن يكون بريد إلكتروني صحيح";
        }
    }
    
    return $errors;
}

/**
 * تشفير كلمة المرور
 */
function hashPassword($password) {
    return password_hash($password, PASSWORD_DEFAULT);
}

/**
 * التحقق من كلمة المرور
 */
function verifyPassword($password, $hash) {
    return password_verify($password, $hash);
}

/**
 * توليد رمز عشوائي
 */
function generateToken($length = 32) {
    return bin2hex(random_bytes($length));
}

/**
 * تسجيل الأخطاء
 */
function logError($message, $context = []) {
    $log = date('Y-m-d H:i:s') . " - " . $message;
    if (!empty($context)) {
        $log .= " - Context: " . json_encode($context, JSON_UNESCAPED_UNICODE);
    }
    error_log($log . PHP_EOL, 3, '../logs/error.log');
}

/**
 * تسجيل العمليات
 */
function logActivity($user_id, $action, $details = null) {
    try {
        $db = getDB();
        $stmt = $db->prepare("
            INSERT INTO activity_log (user_id, action, details, created_at) 
            VALUES (?, ?, ?, NOW())
        ");
        $stmt->execute([$user_id, $action, $details]);
    } catch (Exception $e) {
        logError("Failed to log activity: " . $e->getMessage());
    }
}

// إنشاء مجلدات ضرورية
$directories = ['../uploads', '../logs'];
foreach ($directories as $dir) {
    if (!is_dir($dir)) {
        mkdir($dir, 0755, true);
    }
}

// تعيين المنطقة الزمنية
date_default_timezone_set('Asia/Riyadh');

// إعداد معالجة الأخطاء
set_error_handler(function($severity, $message, $file, $line) {
    if (!(error_reporting() & $severity)) {
        return false;
    }
    logError("PHP Error: $message in $file on line $line");
    return true;
});

set_exception_handler(function($exception) {
    logError("Uncaught Exception: " . $exception->getMessage());
    if (!headers_sent()) {
        sendError("حدث خطأ داخلي في الخادم", 500);
    }
});
?>
