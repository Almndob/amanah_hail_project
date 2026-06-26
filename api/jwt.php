<?php
/**
 * مكتبة JWT للمصادقة
 * JWT Library for Authentication
 */

class JWT {
    
    /**
     * إنشاء JWT Token
     */
    public static function encode($payload, $secret = null) {
        $secret = $secret ?: JWT_SECRET;
        
        // Header
        $header = json_encode(['typ' => 'JWT', 'alg' => JWT_ALGORITHM]);
        $headerEncoded = self::base64UrlEncode($header);
        
        // Payload
        $payload['iat'] = time(); // Issued at
        $payload['exp'] = time() + JWT_EXPIRATION; // Expiration
        $payloadJson = json_encode($payload);
        $payloadEncoded = self::base64UrlEncode($payloadJson);
        
        // Signature
        $signature = hash_hmac('sha256', $headerEncoded . '.' . $payloadEncoded, $secret, true);
        $signatureEncoded = self::base64UrlEncode($signature);
        
        return $headerEncoded . '.' . $payloadEncoded . '.' . $signatureEncoded;
    }
    
    /**
     * فك تشفير JWT Token
     */
    public static function decode($token, $secret = null) {
        $secret = $secret ?: JWT_SECRET;
        
        $parts = explode('.', $token);
        if (count($parts) !== 3) {
            throw new Exception('Invalid token format');
        }
        
        list($headerEncoded, $payloadEncoded, $signatureEncoded) = $parts;
        
        // Verify signature
        $signature = self::base64UrlDecode($signatureEncoded);
        $expectedSignature = hash_hmac('sha256', $headerEncoded . '.' . $payloadEncoded, $secret, true);
        
        if (!hash_equals($signature, $expectedSignature)) {
            throw new Exception('Invalid token signature');
        }
        
        // Decode payload
        $payload = json_decode(self::base64UrlDecode($payloadEncoded), true);
        
        if (!$payload) {
            throw new Exception('Invalid token payload');
        }
        
        // Check expiration
        if (isset($payload['exp']) && $payload['exp'] < time()) {
            throw new Exception('Token has expired');
        }
        
        return $payload;
    }
    
    /**
     * التحقق من صحة Token
     */
    public static function verify($token, $secret = null) {
        try {
            self::decode($token, $secret);
            return true;
        } catch (Exception $e) {
            return false;
        }
    }
    
    /**
     * Base64 URL Encode
     */
    private static function base64UrlEncode($data) {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }
    
    /**
     * Base64 URL Decode
     */
    private static function base64UrlDecode($data) {
        return base64_decode(str_pad(strtr($data, '-_', '+/'), strlen($data) % 4, '=', STR_PAD_RIGHT));
    }
}

/**
 * فئة المصادقة
 */
class Auth {
    
    /**
     * الحصول على المستخدم الحالي من Token
     */
    public static function getCurrentUser() {
        $token = self::getBearerToken();
        
        if (!$token) {
            return null;
        }
        
        try {
            $payload = JWT::decode($token);
            
            // Get user from database
            $db = getDB();
            $stmt = $db->prepare("SELECT * FROM users WHERE user_id = ? AND user_type != 'deleted'");
            $stmt->execute([$payload['user_id']]);
            $user = $stmt->fetch();
            
            if (!$user) {
                return null;
            }
            
            // Remove sensitive data
            unset($user['password_hash']);
            
            return $user;
        } catch (Exception $e) {
            return null;
        }
    }
    
    /**
     * التحقق من المصادقة
     */
    public static function requireAuth() {
        $user = self::getCurrentUser();
        
        if (!$user) {
            sendError('غير مصرح لك بالوصول', 401, 'UNAUTHORIZED');
        }
        
        return $user;
    }
    
    /**
     * التحقق من الصلاحيات
     */
    public static function requireRole($allowedRoles) {
        $user = self::requireAuth();
        
        if (!in_array($user['user_type'], $allowedRoles)) {
            sendError('ليس لديك صلاحية للوصول لهذا المورد', 403, 'FORBIDDEN');
        }
        
        return $user;
    }
    
    /**
     * الحصول على Bearer Token من Header
     */
    private static function getBearerToken() {
        $headers = getallheaders();
        
        if (isset($headers['Authorization'])) {
            $authHeader = $headers['Authorization'];
            if (preg_match('/Bearer\s+(.*)$/i', $authHeader, $matches)) {
                return $matches[1];
            }
        }
        
        return null;
    }
    
    /**
     * تسجيل الدخول
     */
    public static function login($identifier, $password) {
        $db = getDB();
        
        // البحث عن المستخدم برقم الهوية أو اسم المستخدم
        $stmt = $db->prepare("
            SELECT * FROM users 
            WHERE (national_id = ? OR email = ?) 
            AND user_type != 'deleted'
        ");
        $stmt->execute([$identifier, $identifier]);
        $user = $stmt->fetch();
        
        if (!$user || !verifyPassword($password, $user['password_hash'])) {
            // تسجيل محاولة دخول فاشلة
            self::logFailedLogin($identifier);
            throw new Exception('بيانات الدخول غير صحيحة');
        }
        
        // التحقق من حالة الحساب
        if (isset($user['status']) && $user['status'] === 'blocked') {
            throw new Exception('تم حظر حسابك. يرجى التواصل مع الإدارة');
        }
        
        // إنشاء JWT Token
        $payload = [
            'user_id' => $user['user_id'],
            'user_type' => $user['user_type'],
            'national_id' => $user['national_id']
        ];
        
        $token = JWT::encode($payload);
        
        // تسجيل نشاط تسجيل الدخول
        logActivity($user['user_id'], 'login', 'تسجيل دخول ناجح');
        
        // إزالة البيانات الحساسة
        unset($user['password_hash']);
        
        return [
            'token' => $token,
            'user' => $user
        ];
    }
    
    /**
     * تسجيل محاولة دخول فاشلة
     */
    private static function logFailedLogin($identifier) {
        try {
            $db = getDB();
            $stmt = $db->prepare("
                INSERT INTO failed_logins (identifier, ip_address, attempted_at) 
                VALUES (?, ?, NOW())
            ");
            $stmt->execute([$identifier, $_SERVER['REMOTE_ADDR'] ?? 'unknown']);
        } catch (Exception $e) {
            logError("Failed to log failed login attempt: " . $e->getMessage());
        }
    }
    
    /**
     * تسجيل مستخدم جديد (مواطن)
     */
    public static function register($data) {
        $db = getDB();
        
        // التحقق من عدم وجود المستخدم مسبقاً
        $stmt = $db->prepare("
            SELECT user_id FROM users 
            WHERE national_id = ? OR email = ?
        ");
        $stmt->execute([$data['national_id'], $data['email']]);
        
        if ($stmt->fetch()) {
            throw new Exception('المستخدم موجود مسبقاً');
        }
        
        // تشفير كلمة المرور
        $passwordHash = hashPassword($data['password']);
        
        // إدراج المستخدم الجديد
        $stmt = $db->prepare("
            INSERT INTO users (national_id, full_name, phone_number, email, password_hash, user_type, created_at) 
            VALUES (?, ?, ?, ?, ?, 'citizen', NOW())
        ");
        
        $stmt->execute([
            $data['national_id'],
            $data['full_name'],
            $data['phone_number'],
            $data['email'],
            $passwordHash
        ]);
        
        $userId = $db->lastInsertId();
        
        // تسجيل النشاط
        logActivity($userId, 'register', 'إنشاء حساب جديد');
        
        return $userId;
    }
    
    /**
     * تغيير كلمة المرور
     */
    public static function changePassword($userId, $currentPassword, $newPassword) {
        $db = getDB();
        
        // التحقق من كلمة المرور الحالية
        $stmt = $db->prepare("SELECT password_hash FROM users WHERE user_id = ?");
        $stmt->execute([$userId]);
        $user = $stmt->fetch();
        
        if (!$user || !verifyPassword($currentPassword, $user['password_hash'])) {
            throw new Exception('كلمة المرور الحالية غير صحيحة');
        }
        
        // تحديث كلمة المرور
        $newPasswordHash = hashPassword($newPassword);
        $stmt = $db->prepare("UPDATE users SET password_hash = ?, updated_at = NOW() WHERE user_id = ?");
        $stmt->execute([$newPasswordHash, $userId]);
        
        // تسجيل النشاط
        logActivity($userId, 'password_change', 'تغيير كلمة المرور');
        
        return true;
    }
    
    /**
     * إعادة تعيين كلمة المرور
     */
    public static function resetPassword($identifier) {
        $db = getDB();
        
        // البحث عن المستخدم
        $stmt = $db->prepare("
            SELECT user_id, email, phone_number FROM users 
            WHERE national_id = ? OR email = ?
        ");
        $stmt->execute([$identifier, $identifier]);
        $user = $stmt->fetch();
        
        if (!$user) {
            throw new Exception('المستخدم غير موجود');
        }
        
        // إنشاء رمز إعادة التعيين
        $resetToken = generateToken(16);
        $expiresAt = date('Y-m-d H:i:s', time() + 3600); // ساعة واحدة
        
        // حفظ رمز إعادة التعيين
        $stmt = $db->prepare("
            INSERT INTO password_resets (user_id, token, expires_at, created_at) 
            VALUES (?, ?, ?, NOW())
            ON DUPLICATE KEY UPDATE 
            token = VALUES(token), 
            expires_at = VALUES(expires_at), 
            created_at = VALUES(created_at)
        ");
        $stmt->execute([$user['user_id'], $resetToken, $expiresAt]);
        
        // هنا يمكن إرسال الرمز عبر SMS أو Email
        // في هذا المثال سنعيد الرمز مباشرة (للتطوير فقط)
        
        return [
            'reset_token' => $resetToken,
            'message' => 'تم إرسال رمز إعادة التعيين'
        ];
    }
}
?>
