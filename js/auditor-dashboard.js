// Auditor Dashboard JavaScript

// Global variables
let currentUser = null;
let currentTransactions = [];
let currentTransaction = null;
let currentPage = 1;

// Initialize dashboard
document.addEventListener('DOMContentLoaded', function() {
    // Check authentication and role
    if (!requireAuth() || !requireRole(['auditor'])) {
        return;
    }
    
    // Get current user
    currentUser = getCurrentUser();
    if (!currentUser) {
        logout();
        return;
    }
    
    // Initialize dashboard
    initializeDashboard();
    
    // Setup event listeners
    setupEventListeners();
    
    // Load initial data
    loadDashboardData();
});

/**
 * Initialize dashboard components
 */
function initializeDashboard() {
    // Update user name
    document.getElementById('userName').textContent = currentUser.full_name;
    
    // Setup navigation
    setupNavigation();
    
    // Show dashboard section by default
    showSection('dashboard');
}

/**
 * Setup event listeners
 */
function setupEventListeners() {
    // Sidebar toggle
    const sidebarToggle = document.getElementById('sidebarToggle');
    if (sidebarToggle) {
        sidebarToggle.addEventListener('click', toggleSidebar);
    }
    
    // Navigation links
    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', handleNavigation);
    });
    
    // Search and filters
    const pendingSearch = document.getElementById('pendingSearch');
    if (pendingSearch) {
        pendingSearch.addEventListener('input', debounce(handlePendingSearch, 300));
    }
    
    const serviceFilter = document.getElementById('serviceFilter');
    if (serviceFilter) {
        serviceFilter.addEventListener('change', handleServiceFilter);
    }
    
    const processedFilter = document.getElementById('processedFilter');
    if (processedFilter) {
        processedFilter.addEventListener('change', handleProcessedFilter);
    }
    
    // Profile form
    const profileForm = document.getElementById('profileForm');
    if (profileForm) {
        profileForm.addEventListener('submit', handleProfileUpdate);
    }
    
    // Password form
    const passwordForm = document.getElementById('passwordForm');
    if (passwordForm) {
        passwordForm.addEventListener('submit', handlePasswordChange);
    }
    
    // Return reason form
    const returnReasonForm = document.getElementById('returnReasonForm');
    if (returnReasonForm) {
        returnReasonForm.addEventListener('submit', handleReturnTransaction);
    }
}

/**
 * Setup navigation
 */
function setupNavigation() {
    // Handle section switching
    document.querySelectorAll('[data-section]').forEach(element => {
        element.addEventListener('click', function(e) {
            e.preventDefault();
            const section = this.getAttribute('data-section');
            showSection(section);
        });
    });
}

/**
 * Handle navigation clicks
 */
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
        'pending-review': 'المعاملات الجديدة - بانتظار المراجعة',
        'returned-transactions': 'المعاملات المعادة للمواطنين',
        'processed-transactions': 'المعاملات المعالجة',
        'notifications': 'الإشعارات',
        'profile': 'ملفي الشخصي'
    };
    
    const pageTitle = document.getElementById('pageTitle');
    if (pageTitle && titles[sectionName]) {
        pageTitle.textContent = titles[sectionName];
    }
    
    // Load section-specific data
    switch (sectionName) {
        case 'dashboard':
            loadDashboardData();
            break;
        case 'pending-review':
            loadPendingTransactions();
            break;
        case 'returned-transactions':
            loadReturnedTransactions();
            break;
        case 'processed-transactions':
            loadProcessedTransactions();
            break;
        case 'notifications':
            loadNotifications();
            break;
        case 'profile':
            loadProfile();
            break;
    }
}

/**
 * Toggle sidebar on mobile
 */
function toggleSidebar() {
    const sidebar = document.querySelector('.sidebar');
    sidebar.classList.toggle('active');
}

/**
 * Load dashboard data
 */
async function loadDashboardData() {
    try {
        showLoading();
        
        // Load transactions for stats
        const response = await apiRequest('api/transactions.php?role=auditor');
        if (response && response.success) {
            currentTransactions = response.transactions || [];
            updateDashboardStats();
            displayRecentActivity();
        }
        
        // Load services for filter
        await loadServicesFilter();
        
        hideLoading();
    } catch (error) {
        console.error('Error loading dashboard data:', error);
        showNotification('حدث خطأ في تحميل البيانات', 'error');
        hideLoading();
    }
}

/**
 * Update dashboard statistics
 */
function updateDashboardStats() {
    const total = currentTransactions.length;
    const pending = currentTransactions.filter(t => t.status === 'new').length;
    const processedToday = currentTransactions.filter(t => {
        const today = new Date().toDateString();
        const lastUpdated = new Date(t.last_updated).toDateString();
        return lastUpdated === today && t.status !== 'new';
    }).length;
    const returned = currentTransactions.filter(t => t.status === 'returned_to_citizen').length;
    
    // Update stat cards
    document.getElementById('totalTransactions').textContent = total;
    document.getElementById('pendingTransactions').textContent = pending;
    document.getElementById('processedTransactions').textContent = processedToday;
    document.getElementById('returnedTransactions').textContent = returned;
    
    // Update notification badges
    document.getElementById('pendingCount').textContent = pending;
    
    // Animate counters
    animateCounters();
}

/**
 * Display recent activity
 */
function displayRecentActivity() {
    const container = document.getElementById('recentActivity');
    if (!container) return;
    
    const recentTransactions = currentTransactions
        .sort((a, b) => new Date(b.last_updated) - new Date(a.last_updated))
        .slice(0, 5);
    
    if (recentTransactions.length === 0) {
        container.innerHTML = '<p class="no-data">لا توجد أنشطة حديثة</p>';
        return;
    }
    
    container.innerHTML = recentTransactions.map(transaction => `
        <div class="activity-item">
            <div class="activity-icon ${getStatusClass(transaction.status)}">
                <i class="${getStatusIcon(transaction.status)}"></i>
            </div>
            <div class="activity-content">
                <div class="activity-title">معاملة #${transaction.transaction_id}</div>
                <div class="activity-description">${transaction.service_name} - ${transaction.citizen_name}</div>
                <div class="activity-time">${formatDateTime(transaction.last_updated)}</div>
            </div>
            <div class="activity-status ${getStatusClass(transaction.status)}">
                ${getStatusText(transaction.status)}
            </div>
        </div>
    `).join('');
}

/**
 * Load pending transactions
 */
async function loadPendingTransactions(page = 1) {
    try {
        showLoading();
        
        const params = new URLSearchParams({
            page: page,
            limit: 20,
            status: 'new'
        });
        
        // Add filters
        const serviceFilter = document.getElementById('serviceFilter');
        if (serviceFilter && serviceFilter.value) {
            params.append('service_id', serviceFilter.value);
        }
        
        const searchInput = document.getElementById('pendingSearch');
        if (searchInput && searchInput.value) {
            params.append('search', searchInput.value);
        }
        
        const response = await apiRequest(`api/transactions.php?${params}`);
        
        if (response && response.success) {
            currentTransactions = response.transactions || [];
            displayPendingTransactionsTable();
            displayPagination(response.pagination, 'pendingPagination', 'loadPendingTransactions');
        }
        
        hideLoading();
    } catch (error) {
        console.error('Error loading pending transactions:', error);
        showNotification('حدث خطأ في تحميل المعاملات', 'error');
        hideLoading();
    }
}

/**
 * Display pending transactions table
 */
function displayPendingTransactionsTable() {
    const tbody = document.getElementById('pendingTableBody');
    if (!tbody) return;
    
    if (currentTransactions.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" style="text-align: center; padding: 2rem; color: #666;">
                    لا توجد معاملات جديدة
                </td>
            </tr>
        `;
        return;
    }
    
    tbody.innerHTML = currentTransactions.map(transaction => `
        <tr>
            <td>#${transaction.transaction_id}</td>
            <td>${transaction.citizen_name}</td>
            <td>${transaction.citizen_national_id}</td>
            <td>${transaction.service_name}</td>
            <td>${formatDate(transaction.submission_date)}</td>
            <td>
                <span class="priority-badge ${getPriorityClass(transaction.priority || 'normal')}">
                    ${getPriorityText(transaction.priority || 'normal')}
                </span>
            </td>
            <td>
                <button class="action-btn btn-view" onclick="reviewTransaction(${transaction.transaction_id})">
                    <i class="fas fa-eye"></i> مراجعة
                </button>
            </td>
        </tr>
    `).join('');
}

/**
 * Load returned transactions
 */
async function loadReturnedTransactions() {
    try {
        showLoading();
        
        const response = await apiRequest('api/transactions.php?status=returned_to_citizen');
        
        if (response && response.success) {
            displayReturnedTransactionsTable(response.transactions || []);
        }
        
        hideLoading();
    } catch (error) {
        console.error('Error loading returned transactions:', error);
        showNotification('حدث خطأ في تحميل المعاملات المعادة', 'error');
        hideLoading();
    }
}

/**
 * Display returned transactions table
 */
function displayReturnedTransactionsTable(transactions) {
    const tbody = document.getElementById('returnedTableBody');
    if (!tbody) return;
    
    if (transactions.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" style="text-align: center; padding: 2rem; color: #666;">
                    لا توجد معاملات معادة
                </td>
            </tr>
        `;
        return;
    }
    
    tbody.innerHTML = transactions.map(transaction => `
        <tr>
            <td>#${transaction.transaction_id}</td>
            <td>${transaction.citizen_name}</td>
            <td>${transaction.service_name}</td>
            <td>${formatDate(transaction.last_updated)}</td>
            <td>${transaction.return_reason || 'غير محدد'}</td>
            <td>
                <span class="transaction-status ${getStatusClass(transaction.status)}">
                    ${getStatusText(transaction.status)}
                </span>
            </td>
            <td>
                <button class="action-btn btn-view" onclick="viewTransactionDetails(${transaction.transaction_id})">
                    <i class="fas fa-eye"></i> عرض
                </button>
            </td>
        </tr>
    `).join('');
}

/**
 * Load processed transactions
 */
async function loadProcessedTransactions() {
    try {
        showLoading();
        
        const params = new URLSearchParams();
        
        // Add filter
        const processedFilter = document.getElementById('processedFilter');
        if (processedFilter && processedFilter.value) {
            if (processedFilter.value === 'forwarded') {
                params.append('status', 'under_review_specialist');
            } else if (processedFilter.value === 'returned') {
                params.append('status', 'returned_to_citizen');
            }
        } else {
            params.append('processed_by_auditor', 'true');
        }
        
        const response = await apiRequest(`api/transactions.php?${params}`);
        
        if (response && response.success) {
            displayProcessedTransactionsTable(response.transactions || []);
        }
        
        hideLoading();
    } catch (error) {
        console.error('Error loading processed transactions:', error);
        showNotification('حدث خطأ في تحميل المعاملات المعالجة', 'error');
        hideLoading();
    }
}

/**
 * Display processed transactions table
 */
function displayProcessedTransactionsTable(transactions) {
    const tbody = document.getElementById('processedTableBody');
    if (!tbody) return;
    
    if (transactions.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" style="text-align: center; padding: 2rem; color: #666;">
                    لا توجد معاملات معالجة
                </td>
            </tr>
        `;
        return;
    }
    
    tbody.innerHTML = transactions.map(transaction => `
        <tr>
            <td>#${transaction.transaction_id}</td>
            <td>${transaction.citizen_name}</td>
            <td>${transaction.service_name}</td>
            <td>${formatDate(transaction.last_updated)}</td>
            <td>${getActionText(transaction.status)}</td>
            <td>
                <span class="transaction-status ${getStatusClass(transaction.status)}">
                    ${getStatusText(transaction.status)}
                </span>
            </td>
            <td>
                <button class="action-btn btn-view" onclick="viewTransactionDetails(${transaction.transaction_id})">
                    <i class="fas fa-eye"></i> عرض
                </button>
            </td>
        </tr>
    `).join('');
}

/**
 * Review transaction
 */
async function reviewTransaction(transactionId) {
    try {
        showLoading();
        
        const response = await apiRequest(`api/transaction-details.php?id=${transactionId}`);
        
        if (response && response.success) {
            currentTransaction = response.transaction;
            displayReviewModal(response.transaction);
        } else {
            showNotification('حدث خطأ في تحميل تفاصيل المعاملة', 'error');
        }
        
        hideLoading();
    } catch (error) {
        console.error('Error loading transaction details:', error);
        showNotification('حدث خطأ في تحميل تفاصيل المعاملة', 'error');
        hideLoading();
    }
}

/**
 * Display review modal
 */
function displayReviewModal(transaction) {
    const modal = document.getElementById('reviewModal');
    const modalBody = document.getElementById('reviewModalBody');
    
    if (!modal || !modalBody) return;
    
    modalBody.innerHTML = `
        <div class="transaction-review">
            <div class="review-section">
                <h4>معلومات المعاملة</h4>
                <div class="detail-grid">
                    <div class="detail-item">
                        <label>رقم المعاملة:</label>
                        <span>#${transaction.transaction_id}</span>
                    </div>
                    <div class="detail-item">
                        <label>نوع الخدمة:</label>
                        <span>${transaction.service_name}</span>
                    </div>
                    <div class="detail-item">
                        <label>تاريخ التقديم:</label>
                        <span>${formatDate(transaction.submission_date)}</span>
                    </div>
                    <div class="detail-item">
                        <label>الحالة:</label>
                        <span class="transaction-status ${getStatusClass(transaction.status)}">
                            ${getStatusText(transaction.status)}
                        </span>
                    </div>
                </div>
            </div>
            
            <div class="review-section">
                <h4>معلومات المواطن</h4>
                <div class="detail-grid">
                    <div class="detail-item">
                        <label>الاسم الكامل:</label>
                        <span>${transaction.citizen_name}</span>
                    </div>
                    <div class="detail-item">
                        <label>رقم الهوية:</label>
                        <span>${transaction.citizen_national_id}</span>
                    </div>
                    <div class="detail-item">
                        <label>رقم الجوال:</label>
                        <span>${transaction.citizen_phone || 'غير محدد'}</span>
                    </div>
                    <div class="detail-item">
                        <label>البريد الإلكتروني:</label>
                        <span>${transaction.citizen_email || 'غير محدد'}</span>
                    </div>
                </div>
            </div>
            
            <div class="review-section">
                <h4>تفاصيل الطلب</h4>
                <div class="transaction-details">
                    ${transaction.details ? Object.entries(transaction.details).map(([key, value]) => `
                        <div class="detail-item">
                            <label>${key}:</label>
                            <span>${value}</span>
                        </div>
                    `).join('') : '<p>لا توجد تفاصيل إضافية</p>'}
                </div>
            </div>
            
            <div class="review-section">
                <h4>المرفقات</h4>
                <div class="attachments-list">
                    ${transaction.attachments && transaction.attachments.length > 0 ? 
                        transaction.attachments.map(attachment => `
                            <div class="attachment-item">
                                <i class="fas fa-file"></i>
                                <span>${attachment.file_name}</span>
                                <button class="btn-link" onclick="viewAttachment('${attachment.file_path}')">
                                    <i class="fas fa-eye"></i> عرض
                                </button>
                            </div>
                        `).join('') : 
                        '<p>لا توجد مرفقات</p>'
                    }
                </div>
            </div>
            
            <div class="review-section">
                <h4>ملاحظات المراجعة</h4>
                <textarea id="reviewNotes" class="form-input" rows="4" placeholder="اكتب ملاحظاتك حول المعاملة..."></textarea>
            </div>
        </div>
    `;
    
    modal.classList.add('active');
}

/**
 * Forward transaction to specialist
 */
async function forwardTransaction() {
    if (!currentTransaction) return;
    
    const notes = document.getElementById('reviewNotes').value;
    
    try {
        showLoading();
        
        const response = await apiRequest('api/transactions.php', {
            method: 'PUT',
            body: JSON.stringify({
                transaction_id: currentTransaction.transaction_id,
                action: 'forward',
                notes: notes
            })
        });
        
        if (response && response.success) {
            showNotification('تم توجيه المعاملة للمختص بنجاح', 'success');
            closeReviewModal();
            loadPendingTransactions();
            loadDashboardData();
        } else {
            showNotification(response?.message || 'حدث خطأ في توجيه المعاملة', 'error');
        }
        
        hideLoading();
    } catch (error) {
        console.error('Error forwarding transaction:', error);
        showNotification('حدث خطأ في توجيه المعاملة', 'error');
        hideLoading();
    }
}

/**
 * Return transaction to user
 */
function returnToUser() {
    const modal = document.getElementById('returnReasonModal');
    if (modal) {
        modal.classList.add('active');
    }
}

/**
 * Handle return transaction
 */
async function handleReturnTransaction(e) {
    e.preventDefault();
    
    if (!currentTransaction) return;
    
    const reason = document.getElementById('returnReason').value;
    const notes = document.getElementById('returnNotes').value;
    
    if (!reason) {
        showNotification('يرجى اختيار سبب الإعادة', 'error');
        return;
    }
    
    try {
        showLoading();
        
        const response = await apiRequest('api/transactions.php', {
            method: 'PUT',
            body: JSON.stringify({
                transaction_id: currentTransaction.transaction_id,
                action: 'return',
                return_reason: reason,
                notes: notes
            })
        });
        
        if (response && response.success) {
            showNotification('تم إعادة المعاملة للمواطن بنجاح', 'success');
            closeReturnReasonModal();
            closeReviewModal();
            loadPendingTransactions();
            loadDashboardData();
        } else {
            showNotification(response?.message || 'حدث خطأ في إعادة المعاملة', 'error');
        }
        
        hideLoading();
    } catch (error) {
        console.error('Error returning transaction:', error);
        showNotification('حدث خطأ في إعادة المعاملة', 'error');
        hideLoading();
    }
}

/**
 * Close review modal
 */
function closeReviewModal() {
    const modal = document.getElementById('reviewModal');
    if (modal) {
        modal.classList.remove('active');
    }
    currentTransaction = null;
}

/**
 * Close return reason modal
 */
function closeReturnReasonModal() {
    const modal = document.getElementById('returnReasonModal');
    if (modal) {
        modal.classList.remove('active');
    }
    
    // Reset form
    const form = document.getElementById('returnReasonForm');
    if (form) {
        form.reset();
    }
}

/**
 * Load services for filter
 */
async function loadServicesFilter() {
    try {
        const response = await apiRequest('api/services.php');
        if (response && response.success) {
            const serviceFilter = document.getElementById('serviceFilter');
            if (serviceFilter) {
                serviceFilter.innerHTML = '<option value="">جميع الخدمات</option>' +
                    response.services.map(service => 
                        `<option value="${service.service_id}">${service.service_name}</option>`
                    ).join('');
            }
        }
    } catch (error) {
        console.error('Error loading services:', error);
    }
}

/**
 * Event handlers
 */
function handlePendingSearch() {
    currentPage = 1;
    loadPendingTransactions(currentPage);
}

function handleServiceFilter() {
    currentPage = 1;
    loadPendingTransactions(currentPage);
}

function handleProcessedFilter() {
    loadProcessedTransactions();
}

/**
 * Utility functions
 */
function getPriorityClass(priority) {
    const classes = {
        'high': 'priority-high',
        'normal': 'priority-normal',
        'low': 'priority-low'
    };
    return classes[priority] || 'priority-normal';
}

function getPriorityText(priority) {
    const texts = {
        'high': 'عالية',
        'normal': 'عادية',
        'low': 'منخفضة'
    };
    return texts[priority] || 'عادية';
}

function getActionText(status) {
    const actions = {
        'under_review_specialist': 'موجهة للمختص',
        'returned_to_citizen': 'معادة للمواطن'
    };
    return actions[status] || 'غير محدد';
}

function getStatusIcon(status) {
    const icons = {
        'new': 'fas fa-file',
        'under_review_specialist': 'fas fa-arrow-left',
        'returned_to_citizen': 'fas fa-undo',
        'approved': 'fas fa-check',
        'rejected': 'fas fa-times'
    };
    return icons[status] || 'fas fa-file';
}

// Load notifications, profile, and other common functions
// (These would be similar to the citizen dashboard but adapted for auditor role)

function loadNotifications() {
    // Implementation for auditor notifications
    const container = document.getElementById('notificationsList');
    if (container) {
        container.innerHTML = `
            <div class="notification-item">
                <div class="notification-header">
                    <div class="notification-title">معاملة جديدة تحتاج للمراجعة</div>
                    <div class="notification-time">منذ 5 دقائق</div>
                </div>
                <div class="notification-message">
                    تم تقديم معاملة جديدة رقم #1001 من المواطن أحمد محمد وتحتاج للمراجعة الأولية.
                </div>
            </div>
        `;
    }
}

function loadProfile() {
    if (!currentUser) return;
    
    // Fill profile form
    document.getElementById('profileNationalId').value = currentUser.national_id || '';
    document.getElementById('profileFullName').value = currentUser.full_name || '';
    document.getElementById('profilePhone').value = currentUser.phone_number || '';
    document.getElementById('profileEmail').value = currentUser.email || '';
    document.getElementById('profileDepartment').value = currentUser.department || 'إدارة المراجعة الأولية';
    document.getElementById('profileJobTitle').value = 'مدقق أولي';
}

// Common utility functions (same as citizen dashboard)
function getStatusClass(status) {
    const statusClasses = {
        'new': 'status-new',
        'under_review_auditor': 'status-under-review',
        'under_review_specialist': 'status-under-review',
        'pending_manager_approval': 'status-under-review',
        'approved': 'status-approved',
        'rejected': 'status-rejected',
        'returned_to_citizen': 'status-returned'
    };
    return statusClasses[status] || 'status-new';
}

function getStatusText(status) {
    const statusTexts = {
        'new': 'جديد',
        'under_review_auditor': 'قيد المراجعة الأولية',
        'under_review_specialist': 'قيد المراجعة الفنية',
        'pending_manager_approval': 'بانتظار الاعتماد',
        'approved': 'معتمد',
        'rejected': 'مرفوض',
        'returned_to_citizen': 'معاد للتعديل'
    };
    return statusTexts[status] || status;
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

function animateCounters() {
    document.querySelectorAll('.stat-number').forEach(element => {
        const target = parseInt(element.textContent);
        animateCounter(element, target);
    });
}

function showLoading() {
    // Implementation for loading indicator
}

function hideLoading() {
    // Implementation for hiding loading indicator
}

function showNotification(message, type = 'info') {
    // Create notification element (same as citizen dashboard)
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

// Close modals when clicking outside
document.addEventListener('click', function(e) {
    const reviewModal = document.getElementById('reviewModal');
    const returnModal = document.getElementById('returnReasonModal');
    
    if (reviewModal && e.target === reviewModal) {
        closeReviewModal();
    }
    
    if (returnModal && e.target === returnModal) {
        closeReturnReasonModal();
    }
});

// Close sidebar when clicking outside on mobile
document.addEventListener('click', function(e) {
    const sidebar = document.querySelector('.sidebar');
    const sidebarToggle = document.getElementById('sidebarToggle');
    
    if (window.innerWidth <= 1024 && 
        sidebar && 
        !sidebar.contains(e.target) && 
        !sidebarToggle.contains(e.target)) {
        sidebar.classList.remove('active');
    }
});
