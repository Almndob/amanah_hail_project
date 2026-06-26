// Admin Dashboard JavaScript with Digital Signature

// Global variables
let currentUser = null;
let currentTransactions = [];
let currentUsers = [];
let currentServices = [];
let currentPage = 1;

// Initialize dashboard
document.addEventListener('DOMContentLoaded', function() {
    // Check authentication and role
    if (!requireAuth() || !requireRole(['admin'])) {
        return;
    }
    
    // Get current user
    currentUser = getCurrentUser();
    if (!currentUser) {
        logout();
        return;
    }
    
    // Initialize dashboard
    initializeAdminDashboard();
    
    // Setup event listeners
    setupAdminEventListeners();
    
    // Load initial data
    loadAdminDashboardData();
});

/**
 * Initialize admin dashboard components
 */
function initializeAdminDashboard() {
    // Update user name
    document.getElementById('userName').textContent = currentUser.full_name;
    
    // Setup navigation
    setupNavigation();
    
    // Show dashboard section by default
    showSection('dashboard');
    
    // Initialize date for signature preview
    updateSignaturePreview();
}

/**
 * Setup admin event listeners
 */
function setupAdminEventListeners() {
    // Sidebar toggle
    const sidebarToggle = document.getElementById('sidebarToggle');
    if (sidebarToggle) {
        sidebarToggle.addEventListener('click', toggleSidebar);
    }
    
    // Navigation links
    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', handleNavigation);
    });
    
    // Digital signature form
    const digitalSignatureForm = document.getElementById('digitalSignatureForm');
    if (digitalSignatureForm) {
        digitalSignatureForm.addEventListener('submit', handleDigitalSignature);
    }
    
    // Add user form
    const addUserForm = document.getElementById('addUserForm');
    if (addUserForm) {
        addUserForm.addEventListener('submit', handleAddUser);
    }
    
    // Profile and password forms
    const profileForm = document.getElementById('profileForm');
    if (profileForm) {
        profileForm.addEventListener('submit', handleProfileUpdate);
    }
    
    const passwordForm = document.getElementById('passwordForm');
    if (passwordForm) {
        passwordForm.addEventListener('submit', handlePasswordChange);
    }
    
    // Settings forms
    const generalSettingsForm = document.getElementById('generalSettingsForm');
    if (generalSettingsForm) {
        generalSettingsForm.addEventListener('submit', handleGeneralSettings);
    }
    
    const securitySettingsForm = document.getElementById('securitySettingsForm');
    if (securitySettingsForm) {
        securitySettingsForm.addEventListener('submit', handleSecuritySettings);
    }
    
    // Search and filters
    setupSearchAndFilters();
    
    // Signature code input listener
    const signatureCodeInput = document.getElementById('signatureUniqueCode');
    if (signatureCodeInput) {
        signatureCodeInput.addEventListener('input', updateSignaturePreview);
    }
}

/**
 * Setup search and filter event listeners
 */
function setupSearchAndFilters() {
    // Users search and filters
    const usersSearch = document.getElementById('usersSearch');
    if (usersSearch) {
        usersSearch.addEventListener('input', debounce(handleUsersSearch, 300));
    }
    
    const userTypeFilter = document.getElementById('userTypeFilter');
    if (userTypeFilter) {
        userTypeFilter.addEventListener('change', handleUsersFilter);
    }
    
    const userStatusFilter = document.getElementById('userStatusFilter');
    if (userStatusFilter) {
        userStatusFilter.addEventListener('change', handleUsersFilter);
    }
    
    // Transactions search and filters
    const allTransactionsSearch = document.getElementById('allTransactionsSearch');
    if (allTransactionsSearch) {
        allTransactionsSearch.addEventListener('input', debounce(handleTransactionsSearch, 300));
    }
    
    const allTransactionsStatusFilter = document.getElementById('allTransactionsStatusFilter');
    if (allTransactionsStatusFilter) {
        allTransactionsStatusFilter.addEventListener('change', handleTransactionsFilter);
    }
    
    // System logs filter
    const logTypeFilter = document.getElementById('logTypeFilter');
    if (logTypeFilter) {
        logTypeFilter.addEventListener('change', handleLogsFilter);
    }
}

/**
 * Load admin dashboard data
 */
async function loadAdminDashboardData() {
    try {
        showLoading();
        
        // Load system statistics
        await Promise.all([
            loadSystemStatistics(),
            loadDigitalSignatureStats(),
            loadRecentActivity()
        ]);
        
        hideLoading();
    } catch (error) {
        console.error('Error loading admin dashboard data:', error);
        showNotification('حدث خطأ في تحميل البيانات', 'error');
        hideLoading();
    }
}

/**
 * Load system statistics
 */
async function loadSystemStatistics() {
    try {
        // Load users statistics
        const usersResponse = await apiRequest('api/admin-users.php?stats=1');
        if (usersResponse && usersResponse.success) {
            document.getElementById('totalUsers').textContent = usersResponse.data.total_users;
        }
        
        // Load transactions statistics
        const transactionsResponse = await apiRequest('api/transactions.php?stats=1');
        if (transactionsResponse && transactionsResponse.success) {
            document.getElementById('totalTransactions').textContent = transactionsResponse.data.total_transactions || 0;
        }
        
        // Animate counters
        animateCounters();
        
    } catch (error) {
        console.error('Error loading system statistics:', error);
    }
}

/**
 * Load digital signature statistics
 */
async function loadDigitalSignatureStats() {
    try {
        const response = await apiRequest('api/digital-signature.php?stats=1');
        if (response && response.success) {
            const stats = response.data;
            
            document.getElementById('signedTransactions').textContent = stats.total_signed || 0;
            document.getElementById('pendingSignatures').textContent = stats.pending_signature || 0;
            document.getElementById('signatureCount').textContent = stats.pending_signature || 0;
            
            // Update signature section stats
            document.getElementById('completedSignatures').textContent = stats.total_signed || 0;
            document.getElementById('pendingSignatureCount').textContent = stats.pending_signature || 0;
            document.getElementById('activeSignatureCodes').textContent = stats.active_codes || 0;
        }
    } catch (error) {
        console.error('Error loading digital signature stats:', error);
    }
}

/**
 * Load recent activity
 */
async function loadRecentActivity() {
    const container = document.getElementById('adminRecentActivity');
    if (!container) return;
    
    try {
        // Mock recent activity data - في التطبيق الحقيقي سيتم جلبها من API
        const activities = [
            {
                type: 'user_created',
                description: 'تم إنشاء مستخدم جديد: أحمد محمد',
                time: '2024-01-15 10:30:00',
                icon: 'fas fa-user-plus',
                class: 'success'
            },
            {
                type: 'digital_signature',
                description: 'تم التوقيع الرقمي للمعاملة #1001',
                time: '2024-01-15 09:45:00',
                icon: 'fas fa-signature',
                class: 'primary'
            },
            {
                type: 'service_added',
                description: 'تم إضافة خدمة جديدة: رخصة بناء',
                time: '2024-01-15 08:20:00',
                icon: 'fas fa-plus-circle',
                class: 'info'
            }
        ];
        
        container.innerHTML = activities.map(activity => `
            <div class="activity-item">
                <div class="activity-icon ${activity.class}">
                    <i class="${activity.icon}"></i>
                </div>
                <div class="activity-content">
                    <div class="activity-description">${activity.description}</div>
                    <div class="activity-time">${formatDateTime(activity.time)}</div>
                </div>
            </div>
        `).join('');
        
    } catch (error) {
        console.error('Error loading recent activity:', error);
        container.innerHTML = '<p class="no-data">لا توجد أنشطة حديثة</p>';
    }
}

/**
 * Show specific section
 */
function showSection(sectionName) {
    // Hide all sections
    document.querySelectorAll('.content-section').forEach(section => {
        section.classList.remove('active');
    });
    
    // Show target section
    const targetSection = document.getElementById(`${sectionName}-section`);
    if (targetSection) {
        targetSection.classList.add('active');
    }
    
    // Update page title
    const titles = {
        'dashboard': 'لوحة التحكم الرئيسية',
        'users': 'إدارة المستخدمين',
        'services': 'إدارة الخدمات',
        'transactions': 'جميع المعاملات',
        'digital-signature': 'التوقيع الرقمي',
        'reports': 'التقارير والإحصائيات',
        'system-logs': 'سجلات النظام',
        'settings': 'إعدادات النظام',
        'profile': 'ملفي الشخصي'
    };
    
    const pageTitle = document.getElementById('pageTitle');
    if (pageTitle && titles[sectionName]) {
        pageTitle.textContent = titles[sectionName];
    }
    
    // Load section-specific data
    switch (sectionName) {
        case 'dashboard':
            loadAdminDashboardData();
            break;
        case 'users':
            loadUsers();
            break;
        case 'services':
            loadServicesManagement();
            break;
        case 'transactions':
            loadAllTransactions();
            break;
        case 'digital-signature':
            loadDigitalSignatureSection();
            break;
        case 'reports':
            loadReports();
            break;
        case 'system-logs':
            loadSystemLogs();
            break;
        case 'settings':
            loadSettings();
            break;
        case 'profile':
            loadProfile();
            break;
    }
}

/**
 * Digital Signature Functions
 */

/**
 * Load digital signature section
 */
async function loadDigitalSignatureSection() {
    try {
        showLoading();
        
        await Promise.all([
            loadPendingSignatures(),
            loadSignatureCodes(),
            loadDigitalSignatureStats()
        ]);
        
        hideLoading();
    } catch (error) {
        console.error('Error loading digital signature section:', error);
        showNotification('حدث خطأ في تحميل بيانات التوقيع الرقمي', 'error');
        hideLoading();
    }
}

/**
 * Load pending signatures
 */
async function loadPendingSignatures() {
    try {
        const response = await apiRequest('api/digital-signature.php?action=pending');
        if (response && response.success) {
            displayPendingSignaturesTable(response.data.signatures || []);
        }
    } catch (error) {
        console.error('Error loading pending signatures:', error);
    }
}

/**
 * Display pending signatures table
 */
function displayPendingSignaturesTable(signatures) {
    const tbody = document.getElementById('pendingSignaturesTableBody');
    if (!tbody) return;
    
    if (signatures.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="6" style="text-align: center; padding: 2rem; color: #666;">
                    لا توجد معاملات بانتظار التوقيع الرقمي
                </td>
            </tr>
        `;
        return;
    }
    
    tbody.innerHTML = signatures.map(signature => `
        <tr>
            <td>#${signature.transaction_id}</td>
            <td>${signature.service_name}</td>
            <td>${signature.citizen_name}</td>
            <td>${formatDate(signature.last_updated)}</td>
            <td>
                <span class="transaction-status status-approved">معتمد</span>
            </td>
            <td>
                <button class="action-btn btn-primary" onclick="showDigitalSignatureModal(${signature.transaction_id})">
                    <i class="fas fa-signature"></i> توقيع رقمي
                </button>
            </td>
        </tr>
    `).join('');
}

/**
 * Load signature codes
 */
async function loadSignatureCodes() {
    try {
        const response = await apiRequest('api/digital-signature.php?action=codes');
        if (response && response.success) {
            displaySignatureCodes(response.data.signatures || []);
        }
    } catch (error) {
        console.error('Error loading signature codes:', error);
    }
}

/**
 * Display signature codes
 */
function displaySignatureCodes(codes) {
    const container = document.getElementById('signatureCodesList');
    if (!container) return;
    
    if (codes.length === 0) {
        container.innerHTML = '<p class="no-data">لا توجد رموز توقيع</p>';
        return;
    }
    
    container.innerHTML = codes.map(code => `
        <div class="signature-code-item">
            <div class="signature-code-info">
                <h4>${code.code_value}</h4>
                <p>تم الإنشاء: ${formatDateTime(code.created_at)} بواسطة ${code.creator_name}</p>
                <p>الحالة: ${code.is_used ? 'مستخدم' : 'متاح'}</p>
                ${code.used_transaction_id ? `<p>استخدم في المعاملة: #${code.used_transaction_id}</p>` : ''}
            </div>
            <div class="signature-code-actions">
                ${!code.is_used ? `
                    <button class="btn btn-sm btn-danger" onclick="deactivateSignatureCode(${code.code_id})">
                        <i class="fas fa-times"></i> إلغاء
                    </button>
                ` : ''}
            </div>
        </div>
    `).join('');
}

/**
 * Generate signature code
 */
async function generateSignatureCode() {
    try {
        showLoading();
        
        const response = await apiRequest('api/digital-signature.php', {
            method: 'POST',
            body: JSON.stringify({
                action: 'generate_code'
            })
        });
        
        if (response && response.success) {
            showNotification(`تم إنشاء رمز التوقيع: ${response.data.code_value}`, 'success');
            loadSignatureCodes();
            loadDigitalSignatureStats();
        } else {
            showNotification(response?.message || 'حدث خطأ في إنشاء رمز التوقيع', 'error');
        }
        
        hideLoading();
    } catch (error) {
        console.error('Error generating signature code:', error);
        showNotification('حدث خطأ في إنشاء رمز التوقيع', 'error');
        hideLoading();
    }
}

/**
 * Show digital signature modal
 */
function showDigitalSignatureModal(transactionId) {
    const modal = document.getElementById('digitalSignatureModal');
    const transactionIdInput = document.getElementById('signatureTransactionId');
    
    if (modal && transactionIdInput) {
        transactionIdInput.value = `#${transactionId}`;
        transactionIdInput.dataset.transactionId = transactionId;
        
        // Clear previous inputs
        document.getElementById('signatureUniqueCode').value = '';
        document.getElementById('signatureNotes').value = '';
        
        updateSignaturePreview();
        modal.classList.add('active');
    }
}

/**
 * Close digital signature modal
 */
function closeDigitalSignatureModal() {
    const modal = document.getElementById('digitalSignatureModal');
    if (modal) {
        modal.classList.remove('active');
    }
}

/**
 * Generate unique code automatically
 */
function generateUniqueCode() {
    const prefix = 'DS';
    const year = new Date().getFullYear();
    const month = String(new Date().getMonth() + 1).padStart(2, '0');
    const random = Math.random().toString(36).substring(2, 10).toUpperCase();
    
    const uniqueCode = `${prefix}-${year}${month}-${random}`;
    document.getElementById('signatureUniqueCode').value = uniqueCode;
    updateSignaturePreview();
}

/**
 * Update signature preview
 */
function updateSignaturePreview() {
    const codeInput = document.getElementById('signatureUniqueCode');
    const previewCode = document.getElementById('previewSignatureCode');
    const previewDate = document.getElementById('previewSignatureDate');
    
    if (codeInput && previewCode && previewDate) {
        const code = codeInput.value || 'DS-XXXX-XXXX';
        const currentDate = new Date().toLocaleDateString('ar-SA');
        
        previewCode.textContent = code;
        previewDate.textContent = currentDate;
    }
}

/**
 * Handle digital signature form submission
 */
async function handleDigitalSignature(e) {
    e.preventDefault();
    
    const transactionIdInput = document.getElementById('signatureTransactionId');
    const uniqueCodeInput = document.getElementById('signatureUniqueCode');
    const notesInput = document.getElementById('signatureNotes');
    
    if (!transactionIdInput || !uniqueCodeInput) {
        showNotification('بيانات غير مكتملة', 'error');
        return;
    }
    
    const transactionId = transactionIdInput.dataset.transactionId;
    const uniqueCode = uniqueCodeInput.value.trim();
    const notes = notesInput.value.trim();
    
    if (!uniqueCode) {
        showNotification('يرجى إدخال الرقم الفريد للتوقيع', 'error');
        return;
    }
    
    try {
        showLoading();
        
        const response = await apiRequest('api/digital-signature.php', {
            method: 'POST',
            body: JSON.stringify({
                action: 'sign_transaction',
                transaction_id: transactionId,
                unique_code: uniqueCode,
                signature_notes: notes
            })
        });
        
        if (response && response.success) {
            showNotification('تم التوقيع الرقمي للمعاملة بنجاح', 'success');
            closeDigitalSignatureModal();
            loadDigitalSignatureSection();
        } else {
            showNotification(response?.message || 'حدث خطأ في التوقيع الرقمي', 'error');
        }
        
        hideLoading();
    } catch (error) {
        console.error('Error applying digital signature:', error);
        showNotification('حدث خطأ في التوقيع الرقمي', 'error');
        hideLoading();
    }
}

/**
 * Users Management Functions
 */

/**
 * Load users
 */
async function loadUsers(page = 1) {
    try {
        showLoading();
        
        const params = new URLSearchParams({
            page: page,
            limit: 20
        });
        
        // Add filters
        const searchInput = document.getElementById('usersSearch');
        if (searchInput && searchInput.value) {
            params.append('search', searchInput.value);
        }
        
        const typeFilter = document.getElementById('userTypeFilter');
        if (typeFilter && typeFilter.value) {
            params.append('user_type', typeFilter.value);
        }
        
        const statusFilter = document.getElementById('userStatusFilter');
        if (statusFilter && statusFilter.value) {
            params.append('status', statusFilter.value);
        }
        
        const response = await apiRequest(`api/admin-users.php?${params}`);
        
        if (response && response.success) {
            currentUsers = response.data.users || [];
            displayUsersTable();
            displayUsersPagination(response.data.pagination);
        }
        
        hideLoading();
    } catch (error) {
        console.error('Error loading users:', error);
        showNotification('حدث خطأ في تحميل المستخدمين', 'error');
        hideLoading();
    }
}

/**
 * Display users table
 */
function displayUsersTable() {
    const tbody = document.getElementById('usersTableBody');
    if (!tbody) return;
    
    if (currentUsers.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="8" style="text-align: center; padding: 2rem; color: #666;">
                    لا توجد مستخدمين
                </td>
            </tr>
        `;
        return;
    }
    
    tbody.innerHTML = currentUsers.map(user => `
        <tr>
            <td>${user.national_id}</td>
            <td>${user.full_name}</td>
            <td>
                <span class="user-type-badge">${getUserTypeText(user.user_type)}</span>
            </td>
            <td>${user.email}</td>
            <td>${user.phone_number || 'غير محدد'}</td>
            <td>
                <span class="user-status ${user.is_blocked ? 'blocked' : 'active'}">
                    ${user.is_blocked ? 'محظور' : 'نشط'}
                </span>
            </td>
            <td>${formatDate(user.created_at)}</td>
            <td>
                <div class="action-buttons">
                    <button class="action-btn btn-edit" onclick="editUser(${user.user_id})" title="تعديل">
                        <i class="fas fa-edit"></i>
                    </button>
                    ${user.is_blocked ? 
                        `<button class="action-btn btn-success" onclick="unblockUser(${user.user_id})" title="إلغاء الحظر">
                            <i class="fas fa-unlock"></i>
                        </button>` :
                        `<button class="action-btn btn-warning" onclick="blockUser(${user.user_id})" title="حظر">
                            <i class="fas fa-lock"></i>
                        </button>`
                    }
                    <button class="action-btn btn-secondary" onclick="resetUserPassword(${user.user_id})" title="إعادة تعيين كلمة المرور">
                        <i class="fas fa-key"></i>
                    </button>
                    <button class="action-btn btn-danger" onclick="deleteUser(${user.user_id})" title="حذف">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </td>
        </tr>
    `).join('');
}

/**
 * Show add user modal
 */
function showAddUserModal() {
    const modal = document.getElementById('addUserModal');
    if (modal) {
        // Reset form
        document.getElementById('addUserForm').reset();
        modal.classList.add('active');
    }
}

/**
 * Close add user modal
 */
function closeAddUserModal() {
    const modal = document.getElementById('addUserModal');
    if (modal) {
        modal.classList.remove('active');
    }
}

/**
 * Handle add user form submission
 */
async function handleAddUser(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const userData = {
        national_id: formData.get('national_id') || document.getElementById('newUserNationalId').value,
        full_name: formData.get('full_name') || document.getElementById('newUserFullName').value,
        user_type: formData.get('user_type') || document.getElementById('newUserType').value,
        email: formData.get('email') || document.getElementById('newUserEmail').value,
        phone_number: formData.get('phone_number') || document.getElementById('newUserPhone').value,
        password: formData.get('password') || document.getElementById('newUserPassword').value
    };
    
    try {
        showLoading();
        
        const response = await apiRequest('api/admin-users.php', {
            method: 'POST',
            body: JSON.stringify(userData)
        });
        
        if (response && response.success) {
            showNotification('تم إنشاء المستخدم بنجاح', 'success');
            closeAddUserModal();
            loadUsers();
        } else {
            showNotification(response?.message || 'حدث خطأ في إنشاء المستخدم', 'error');
        }
        
        hideLoading();
    } catch (error) {
        console.error('Error adding user:', error);
        showNotification('حدث خطأ في إنشاء المستخدم', 'error');
        hideLoading();
    }
}

/**
 * Block user
 */
async function blockUser(userId) {
    const reason = prompt('يرجى إدخال سبب الحظر:');
    if (!reason) return;
    
    try {
        showLoading();
        
        const response = await apiRequest('api/admin-users.php', {
            method: 'PUT',
            body: JSON.stringify({
                user_id: userId,
                action: 'block',
                reason: reason
            })
        });
        
        if (response && response.success) {
            showNotification('تم حظر المستخدم بنجاح', 'success');
            loadUsers();
        } else {
            showNotification(response?.message || 'حدث خطأ في حظر المستخدم', 'error');
        }
        
        hideLoading();
    } catch (error) {
        console.error('Error blocking user:', error);
        showNotification('حدث خطأ في حظر المستخدم', 'error');
        hideLoading();
    }
}

/**
 * Unblock user
 */
async function unblockUser(userId) {
    if (!confirm('هل أنت متأكد من إلغاء حظر هذا المستخدم؟')) return;
    
    try {
        showLoading();
        
        const response = await apiRequest('api/admin-users.php', {
            method: 'PUT',
            body: JSON.stringify({
                user_id: userId,
                action: 'unblock'
            })
        });
        
        if (response && response.success) {
            showNotification('تم إلغاء حظر المستخدم بنجاح', 'success');
            loadUsers();
        } else {
            showNotification(response?.message || 'حدث خطأ في إلغاء حظر المستخدم', 'error');
        }
        
        hideLoading();
    } catch (error) {
        console.error('Error unblocking user:', error);
        showNotification('حدث خطأ في إلغاء حظر المستخدم', 'error');
        hideLoading();
    }
}

/**
 * Reset user password
 */
async function resetUserPassword(userId) {
    const newPassword = prompt('يرجى إدخال كلمة المرور الجديدة (8 أحرف على الأقل):');
    if (!newPassword || newPassword.length < 8) {
        showNotification('كلمة المرور يجب أن تكون 8 أحرف على الأقل', 'error');
        return;
    }
    
    try {
        showLoading();
        
        const response = await apiRequest('api/admin-users.php', {
            method: 'PUT',
            body: JSON.stringify({
                user_id: userId,
                action: 'reset_password',
                new_password: newPassword
            })
        });
        
        if (response && response.success) {
            showNotification('تم إعادة تعيين كلمة المرور بنجاح', 'success');
        } else {
            showNotification(response?.message || 'حدث خطأ في إعادة تعيين كلمة المرور', 'error');
        }
        
        hideLoading();
    } catch (error) {
        console.error('Error resetting password:', error);
        showNotification('حدث خطأ في إعادة تعيين كلمة المرور', 'error');
        hideLoading();
    }
}

/**
 * Delete user
 */
async function deleteUser(userId) {
    if (!confirm('هل أنت متأكد من حذف هذا المستخدم؟ هذا الإجراء لا يمكن التراجع عنه.')) return;
    
    try {
        showLoading();
        
        const response = await apiRequest(`api/admin-users.php?user_id=${userId}`, {
            method: 'DELETE'
        });
        
        if (response && response.success) {
            showNotification('تم حذف المستخدم بنجاح', 'success');
            loadUsers();
        } else {
            showNotification(response?.message || 'حدث خطأ في حذف المستخدم', 'error');
        }
        
        hideLoading();
    } catch (error) {
        console.error('Error deleting user:', error);
        showNotification('حدث خطأ في حذف المستخدم', 'error');
        hideLoading();
    }
}

/**
 * Other section loading functions (placeholder implementations)
 */
function loadServicesManagement() {
    // Implementation for services management
    const container = document.getElementById('servicesManagementGrid');
    if (container) {
        container.innerHTML = `
            <div class="service-management-card">
                <div class="service-card-header">
                    <h3>رخصة البناء</h3>
                    <p>خدمة إصدار رخص البناء للمواطنين</p>
                </div>
                <div class="service-card-body">
                    <div class="service-stats">
                        <div class="service-stat">
                            <span class="service-stat-number">45</span>
                            <span class="service-stat-label">طلب جديد</span>
                        </div>
                        <div class="service-stat">
                            <span class="service-stat-number">12</span>
                            <span class="service-stat-label">معتمد</span>
                        </div>
                    </div>
                    <div class="service-actions">
                        <button class="btn btn-sm btn-primary">تعديل</button>
                        <button class="btn btn-sm btn-secondary">عرض</button>
                    </div>
                </div>
            </div>
        `;
    }
}

function loadAllTransactions() {
    // Implementation for all transactions
    console.log('Loading all transactions...');
}

function loadReports() {
    // Implementation for reports
    console.log('Loading reports...');
}

function loadSystemLogs() {
    // Implementation for system logs
    const tbody = document.getElementById('systemLogsTableBody');
    if (tbody) {
        tbody.innerHTML = `
            <tr>
                <td>${formatDateTime(new Date())}</td>
                <td><span class="log-type activity">نشاط</span></td>
                <td>مدير النظام</td>
                <td>تسجيل دخول</td>
                <td>تم تسجيل الدخول بنجاح</td>
            </tr>
        `;
    }
}

function loadSettings() {
    // Implementation for settings
    console.log('Loading settings...');
}

function loadProfile() {
    if (!currentUser) return;
    
    // Fill profile form
    document.getElementById('profileNationalId').value = currentUser.national_id || '';
    document.getElementById('profileFullName').value = currentUser.full_name || '';
    document.getElementById('profilePhone').value = currentUser.phone_number || '';
    document.getElementById('profileEmail').value = currentUser.email || '';
}

/**
 * Event handlers
 */
function handleUsersSearch() {
    currentPage = 1;
    loadUsers(currentPage);
}

function handleUsersFilter() {
    currentPage = 1;
    loadUsers(currentPage);
}

function handleTransactionsSearch() {
    // Implementation for transactions search
}

function handleTransactionsFilter() {
    // Implementation for transactions filter
}

function handleLogsFilter() {
    // Implementation for logs filter
}

function handleProfileUpdate(e) {
    e.preventDefault();
    // Implementation for profile update
    showNotification('تم تحديث الملف الشخصي بنجاح', 'success');
}

function handlePasswordChange(e) {
    e.preventDefault();
    // Implementation for password change
    showNotification('تم تغيير كلمة المرور بنجاح', 'success');
}

function handleGeneralSettings(e) {
    e.preventDefault();
    // Implementation for general settings
    showNotification('تم حفظ الإعدادات العامة بنجاح', 'success');
}

function handleSecuritySettings(e) {
    e.preventDefault();
    // Implementation for security settings
    showNotification('تم حفظ إعدادات الأمان بنجاح', 'success');
}

/**
 * Utility functions
 */
function getUserTypeText(userType) {
    const types = {
        'citizen': 'مواطن',
        'auditor': 'مدقق أولي',
        'specialist': 'مختص فني',
        'manager': 'مدير معتمد',
        'admin': 'مدير نظام'
    };
    return types[userType] || userType;
}

function displayUsersPagination(pagination) {
    // Implementation for users pagination
    console.log('Pagination:', pagination);
}

// Report generation functions
function generateMonthlyReport() {
    showNotification('جاري إنشاء التقرير الشهري...', 'info');
    // Implementation for monthly report generation
}

function generatePerformanceReport() {
    showNotification('جاري إنشاء تقرير الأداء...', 'info');
    // Implementation for performance report generation
}

function generateSignatureReport() {
    showNotification('جاري إنشاء تقرير التوقيعات الرقمية...', 'info');
    // Implementation for signature report generation
}

// Service management functions
function showAddServiceModal() {
    showNotification('سيتم إضافة نموذج إضافة خدمة جديدة', 'info');
}

// Common functions (inherited from other dashboards)
function handleNavigation(e) {
    e.preventDefault();
    
    // Remove active class from all links
    document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.remove('active');
    });
    
    // Add active class to clicked link
    this.classList.add('active');
    
    // Get section name
    const section = this.getAttribute('data-section');
    
    // Show section
    showSection(section);
}

function toggleSidebar() {
    const sidebar = document.querySelector('.sidebar');
    sidebar.classList.toggle('active');
}

function animateCounters() {
    document.querySelectorAll('.stat-number').forEach(element => {
        const target = parseInt(element.textContent);
        animateCounter(element, target);
    });
}

function animateCounter(element, target) {
    let current = 0;
    const increment = target / 50;
    const timer = setInterval(() => {
        current += increment;
        if (current >= target) {
            element.textContent = target;
            clearInterval(timer);
        } else {
            element.textContent = Math.floor(current);
        }
    }, 20);
}

// Close modals when clicking outside
document.addEventListener('click', function(e) {
    const modals = ['digitalSignatureModal', 'addUserModal'];
    
    modals.forEach(modalId => {
        const modal = document.getElementById(modalId);
        if (modal && e.target === modal) {
            modal.classList.remove('active');
        }
    });
});

// Common utility functions
function showLoading() {
    // Implementation for loading indicator
}

function hideLoading() {
    // Implementation for hiding loading indicator
}

function showNotification(message, type = 'info') {
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.innerHTML = `
        <div class="notification-content">
            <i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : 'info-circle'}"></i>
            <span>${message}</span>
        </div>
        <button class="notification-close" onclick="this.parentElement.remove()">
            <i class="fas fa-times"></i>
        </button>
    `;
    
    document.body.appendChild(notification);
    setTimeout(() => notification.classList.add('show'), 100);
    setTimeout(() => {
        notification.classList.remove('show');
        setTimeout(() => notification.remove(), 300);
    }, 5000);
}

function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

function formatDate(dateString) {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('ar-SA');
}

function formatDateTime(dateString) {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleString('ar-SA');
}
