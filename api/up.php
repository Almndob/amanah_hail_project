<?php
// بيانات الاتصال بقاعدة البيانات (عدل حسب إعداداتك)
$host = "localhost";
$dbname = "amanah_hail";
$user = "root";
$pass = "";

try {
    $pdo = new PDO("mysql:host=$host;dbname=$dbname;charset=utf8mb4", $user, $pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    ]);

    // 1) إنشاء الجدول إذا غير موجود
    // $pdo->exec("
    //     CREATE TABLE IF NOT EXISTS users (
    //         user_id INT AUTO_INCREMENT PRIMARY KEY,
    //         national_id VARCHAR(15) UNIQUE NOT NULL,
    //         full_name VARCHAR(255) NOT NULL,
    //         phone_number VARCHAR(20) NOT NULL,
    //         email VARCHAR(255) UNIQUE,
    //         password_hash VARCHAR(255) NOT NULL,
    //         user_type ENUM('citizen', 'auditor', 'specialist', 'manager', 'admin') NOT NULL,
    //         created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    //         updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    //     ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    // ");

    // 2) بيانات المستخدمين
    $users = [
        ['1000000000', 'مواطن تجريبي', '0500000000', 'citizen@example.com', 'citizen123', 'citizen'],
        ['1000000001', 'مدقق تجريبي', '0500000001', 'auditor@example.com', 'auditor123', 'auditor'],
        ['1000000002', 'مختص تجريبي', '0500000002', 'specialist@example.com', 'specialist123', 'specialist'],
        ['1000000003', 'مدير تجريبي', '0500000003', 'manager@example.com', 'manager123', 'manager'],
        ['1000000004', 'مدير نظام',   '0500000004', 'admin@example.com', 'admin123', 'admin'],
    ];

    // 3) إدخال أو تحديث بيانات المستخدمين بكلمات سر مشفرة
    $stmt = $pdo->prepare("
        INSERT INTO users (national_id, full_name, phone_number, email, password_hash, user_type)
        VALUES (:nid, :name, :phone, :email, :pass, :type)
        ON DUPLICATE KEY UPDATE 
            full_name = VALUES(full_name),
            phone_number = VALUES(phone_number),
            email = VALUES(email),
            password_hash = VALUES(password_hash),
            user_type = VALUES(user_type)
    ");

    foreach ($users as $u) {
        $stmt->execute([
            ':nid'   => $u[0],
            ':name'  => $u[1],
            ':phone' => $u[2],
            ':email' => $u[3],
            ':pass'  => password_hash($u[4], PASSWORD_DEFAULT), // هنا يتم توليد الهاش
            ':type'  => $u[5],
        ]);
    }

    echo "✅ تم إنشاء الجدول (إن لم يكن موجود) وتحديث/إضافة المستخدمين مع كلمات سر مشفرة.";
} catch (PDOException $e) {
    die("❌ خطأ في قاعدة البيانات: " . $e->getMessage());
}
