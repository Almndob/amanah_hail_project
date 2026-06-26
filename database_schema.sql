-- مخطط قاعدة البيانات المقترح لمشروع 'أمانة حائل بلا ورق'

-- 1. جدول المستخدمين (Users)
CREATE TABLE users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    national_id VARCHAR(15) UNIQUE NOT NULL, -- رقم الهوية الوطنية
    full_name VARCHAR(255) NOT NULL,
    phone_number VARCHAR(20) NOT NULL,
    email VARCHAR(255) UNIQUE, -- اختياري
    password_hash VARCHAR(255) NOT NULL,
    user_type ENUM('citizen', 'auditor', 'specialist', 'manager', 'admin') NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 2. جدول الخدمات (Services)
CREATE TABLE services (
    service_id INT AUTO_INCREMENT PRIMARY KEY,
    service_name VARCHAR(255) UNIQUE NOT NULL,
    service_description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 3. جدول المعاملات (Transactions)
CREATE TABLE transactions (
    transaction_id INT AUTO_INCREMENT PRIMARY KEY,
    citizen_id INT NOT NULL, -- معرف المواطن الذي قدم الطلب
    service_id INT NOT NULL, -- معرف الخدمة المطلوبة
    status ENUM('new', 'under_review_auditor', 'returned_to_citizen', 'under_review_specialist', 'pending_manager_approval', 'approved', 'rejected') NOT NULL DEFAULT 'new',
    submission_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (citizen_id) REFERENCES users(user_id),
    FOREIGN KEY (service_id) REFERENCES services(service_id)
);

-- 4. جدول تفاصيل المعاملة (Transaction_Details) - لتخزين البيانات المدخلة في النماذج
CREATE TABLE transaction_details (
    detail_id INT AUTO_INCREMENT PRIMARY KEY,
    transaction_id INT NOT NULL,
    field_name VARCHAR(255) NOT NULL,
    field_value TEXT,
    FOREIGN KEY (transaction_id) REFERENCES transactions(transaction_id)
);

-- 5. جدول مرفقات المعاملة (Transaction_Attachments)
CREATE TABLE transaction_attachments (
    attachment_id INT AUTO_INCREMENT PRIMARY KEY,
    transaction_id INT NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    file_path VARCHAR(255) NOT NULL, -- المسار على الخادم أو رابط التخزين السحابي
    uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (transaction_id) REFERENCES transactions(transaction_id)
);

-- 6. جدول سجل تدفق العمل (Workflow_Log)
CREATE TABLE workflow_log (
    log_id INT AUTO_INCREMENT PRIMARY KEY,
    transaction_id INT NOT NULL,
    user_id INT, -- الموظف أو المواطن الذي قام بالإجراء
    action_description TEXT NOT NULL, -- وصف الإجراء (مثال: 'تم تقديم الطلب', 'تم توجيه الطلب إلى إدارة...')
    action_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (transaction_id) REFERENCES transactions(transaction_id),
    FOREIGN KEY (user_id) REFERENCES users(user_id)
);

-- 7. جدول الإشعارات (Notifications)
CREATE TABLE notifications (
    notification_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    transaction_id INT, -- يمكن ربط الإشعار بمعاملة معينة
    message TEXT NOT NULL,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id),
    FOREIGN KEY (transaction_id) REFERENCES transactions(transaction_id)
);

-- 8. جدول الملاحظات (Notes) - للملاحظات بين الموظفين والمواطنين
CREATE TABLE notes (
    note_id INT AUTO_INCREMENT PRIMARY KEY,
    transaction_id INT NOT NULL,
    sender_id INT NOT NULL, -- من أرسل الملاحظة (موظف أو مواطن)
    recipient_id INT NOT NULL, -- لمن أرسلت الملاحظة
    note_text TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (transaction_id) REFERENCES transactions(transaction_id),
    FOREIGN KEY (sender_id) REFERENCES users(user_id),
    FOREIGN KEY (recipient_id) REFERENCES users(user_id)
);

-- 9. جدول الإدارات (Departments) - للإدارات التي يتم توجيه المعاملات إليها
CREATE TABLE departments (
    department_id INT AUTO_INCREMENT PRIMARY KEY,
    department_name VARCHAR(255) UNIQUE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 10. جدول صلاحيات الموظفين (Employee_Roles) - لربط الموظفين بالإدارات وتحديد صلاحياتهم
CREATE TABLE employee_roles (
    employee_role_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    department_id INT, -- يمكن أن يكون الموظف تابعاً لإدارة معينة
    role ENUM('auditor', 'specialist', 'manager', 'admin') NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(user_id),
    FOREIGN KEY (department_id) REFERENCES departments(department_id)
);

-- 11. جدول أنواع الخدمات لكل إدارة (Department_Service_Types)
CREATE TABLE department_service_types (
    dept_service_id INT AUTO_INCREMENT PRIMARY KEY,
    department_id INT NOT NULL,
    service_id INT NOT NULL,
    FOREIGN KEY (department_id) REFERENCES departments(department_id),
    FOREIGN KEY (service_id) REFERENCES services(service_id),
    UNIQUE (department_id, service_id) -- لضمان عدم تكرار ربط الخدمة بنفس الإدارة
);

-- بيانات أولية (Seed Data) - أمثلة

INSERT INTO services (service_name, service_description) VALUES
('خدمة هندسية', 'تقديم طلبات رخص البناء والمخططات الهندسية'),
('خدمة عقارية', 'طلبات إفراغ الأراضي وتصاريح البناء'),
('خدمة تجارية', 'تراخيص الأنشطة التجارية وتجديدها'),
('خدمة إدارية', 'طلبات إدارية متنوعة'),
('خدمة مالية', 'طلبات السداد والاسترداد المالي');

INSERT INTO departments (department_name) VALUES
('إدارة الرخص'),
('إدارة التخطيط العمراني'),
('إدارة الشؤون التجارية'),
('إدارة الشؤون المالية');

-- مثال لمستخدمين (كلمات المرور مشفرة افتراضياً)
INSERT INTO users (national_id, full_name, phone_number, email, password_hash, user_type) VALUES
('1000000000', 'مواطن تجريبي', '0500000000', 'citizen@example.com', 'hashed_password_citizen', 'citizen'),
('1000000001', 'مدقق تجريبي', '0500000001', 'auditor@example.com', 'hashed_password_auditor', 'auditor'),
('1000000002', 'مختص تجريبي', '0500000002', 'specialist@example.com', 'hashed_password_specialist', 'specialist'),
('1000000003', 'مدير تجريبي', '0500000003', 'manager@example.com', 'hashed_password_manager', 'manager'),
('1000000004', 'مدير نظام', '0500000004', 'admin@example.com', 'hashed_password_admin', 'admin');

-- ربط الموظفين بالإدارات والأدوار
INSERT INTO employee_roles (user_id, department_id, role) VALUES
((SELECT user_id FROM users WHERE national_id = '1000000001'), NULL, 'auditor'), -- المدقق لا يتبع إدارة محددة في البداية
((SELECT user_id FROM users WHERE national_id = '1000000002'), (SELECT department_id FROM departments WHERE department_name = 'إدارة الرخص'), 'specialist'),
((SELECT user_id FROM users WHERE national_id = '1000000003'), (SELECT department_id FROM departments WHERE department_name = 'إدارة الرخص'), 'manager'),
((SELECT user_id FROM users WHERE national_id = '1000000004'), NULL, 'admin');

-- ربط الخدمات بالإدارات
INSERT INTO department_service_types (department_id, service_id) VALUES
((SELECT department_id FROM departments WHERE department_name = 'إدارة الرخص'), (SELECT service_id FROM services WHERE service_name = 'خدمة هندسية')),
((SELECT department_id FROM departments WHERE department_name = 'إدارة التخطيط العمراني'), (SELECT service_id FROM services WHERE service_name = 'خدمة عقارية')),
((SELECT department_id FROM departments WHERE department_name = 'إدارة الشؤون التجارية'), (SELECT service_id FROM services WHERE service_name = 'خدمة تجارية'));

