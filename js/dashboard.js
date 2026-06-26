// Dashboard JavaScript

// Global variables
let currentUser = null;
let currentTransactions = [];
let currentServices = [];
let currentPage = 1;

// Initialize dashboard
document.addEventListener('DOMContentLoaded', function() {
    // Check authentication
    if (!requireAuth()) {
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
    const searchInput = document.getElementById('transactionSearch');
    if (searchInput) {
        searchInput.addEventListener('input', debounce(handleTransactionSearch, 300));
    }
    
    const statusFilter = document.getElementById('statusFilter');
    if (statusFilter) {
        statusFilter.addEventListener('change', handleStatusFilter);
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
        'transactions': 'معاملاتي',
        'new-service': 'بدء خدمة جديدة',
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
        case 'transactions':
            loadTransactions();
            break;
        case 'new-service':
            loadServices();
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
        const transactionsResponse = await apiRequest('api/transactions.php');
        if (transactionsResponse && transactionsResponse.success) {
            currentTransactions = transactionsResponse.transactions || [];
            updateDashboardStats();
            displayRecentTransactions();
        }
        
        // Load services
        const servicesResponse = await apiRequest('api/services.php');
        if (servicesResponse && servicesResponse.success) {
            currentServices = servicesResponse.services || [];
            displayDashboardServices();
        }
        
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
    const pending = currentTransactions.filter(t => 
        ['new', 'under_review_auditor', 'under_review_specialist', 'pending_manager_approval'].includes(t.status)
    ).length;
    const completed = currentTransactions.filter(t => t.status === 'approved').length;
    const attention = currentTransactions.filter(t => t.status === 'returned_to_citizen').length;
    
    // Update stat cards
    document.getElementById('totalTransactions').textContent = total;
    document.getElementById('pendingTransactions').textContent = pending;
    document.getElementById('completedTransactions').textContent = completed;
    document.getElementById('attentionTransactions').textContent = attention;
    
    // Animate counters
    animateCounters();
}

/**
 * Display recent transactions
 */
function displayRecentTransactions() {
    const container = document.getElementById('recentTransactions');
    if (!container) return;
    
    const recentTransactions = currentTransactions
        .sort((a, b) => new Date(b.last_updated) - new Date(a.last_updated))
        .slice(0, 5);
    
    if (recentTransactions.length === 0) {
        container.innerHTML = '<p class="no-data">لا توجد معاملات حالياً</p>';
        return;
    }
    
    container.innerHTML = recentTransactions.map(transaction => `
        <div class="transaction-item" onclick="viewTransactionDetails(${transaction.transaction_id})">
            <div class="transaction-info">
                <div class="transaction-id">#${transaction.transaction_id}</div>
                <div class="transaction-service">${transaction.service_name}</div>
                <div class="transaction-date">${formatDate(transaction.submission_date)}</div>
            </div>
            <div class="transaction-status ${getStatusClass(transaction.status)}">
                ${getStatusText(transaction.status)}
            </div>
        </div>
    `).join('');
}

/**
 * Display dashboard services
 */
function displayDashboardServices() {
    const container = document.getElementById('servicesGrid');
    if (!container) return;
    
    container.innerHTML = currentServices.slice(0, 5).map(service => `
        <div class="service-item" onclick="startNewService(${service.service_id})">
            <div class="service-icon">
                <i class="${getServiceIcon(service.service_name)}"></i>
            </div>
            <div class="service-name">${service.service_name}</div>
            <div class="service-description">${service.service_description || ''}</div>
        </div>
    `).join('');
}

/**
 * Load transactions
 */
async function loadTransactions(page = 1) {
    try {
        showLoading();
        
        const params = new URLSearchParams({
            page: page,
            limit: 20
        });
        
        // Add filters
        const statusFilter = document.getElementById('statusFilter');
        if (statusFilter && statusFilter.value) {
            params.append('status', statusFilter.value);
        }
        
        const searchInput = document.getElementById('transactionSearch');
        if (searchInput && searchInput.value) {
            params.append('search', searchInput.value);
        }
        
        const response = await apiRequest(`api/transactions.php?${params}`);
        
        if (response && response.success) {
            currentTransactions = response.transactions || [];
            displayTransactionsTable();
            displayPagination(response.pagination);
        }
        
        hideLoading();
    } catch (error) {
        console.error('Error loading transactions:', error);
        showNotification('حدث خطأ في تحميل المعاملات', 'error');
        hideLoading();
    }
}

/**
 * Display transactions table
 */
function displayTransactionsTable() {
    const tbody = document.getElementById('transactionsTableBody');
    if (!tbody) return;
    
    if (currentTransactions.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="6" style="text-align: center; padding: 2rem; color: #666;">
                    لا توجد معاملات
                </td>
            </tr>
        `;
        return;
    }
    
    tbody.innerHTML = currentTransactions.map(transaction => `
        <tr>
            <td>#${transaction.transaction_id}</td>
            <td>${transaction.service_name}</td>
            <td>${formatDate(transaction.submission_date)}</td>
            <td>
                <span class="transaction-status ${getStatusClass(transaction.status)}">
                    ${getStatusText(transaction.status)}
                </span>
            </td>
            <td>${formatDate(transaction.last_updated)}</td>
            <td>
                <button class="action-btn btn-view" onclick="viewTransactionDetails(${transaction.transaction_id})">
                    <i class="fas fa-eye"></i> عرض
                </button>
            </td>
        </tr>
    `).join('');
}

/**
 * Display pagination
 */
function displayPagination(pagination) {
    const container = document.getElementById('transactionsPagination');
    if (!container || !pagination) return;
    
    const { page, pages, total } = pagination;
    
    let paginationHTML = '';
    
    // Previous button
    paginationHTML += `
        <button ${page <= 1 ? 'disabled' : ''} onclick="loadTransactions(${page - 1})">
            <i class="fas fa-chevron-right"></i>
        </button>
    `;
    
    // Page numbers
    const startPage = Math.max(1, page - 2);
    const endPage = Math.min(pages, page + 2);
    
    for (let i = startPage; i <= endPage; i++) {
        paginationHTML += `
            <button class="${i === page ? 'active' : ''}" onclick="loadTransactions(${i})">
                ${i}
            </button>
        `;
    }
    
    // Next button
    paginationHTML += `
        <button ${page >= pages ? 'disabled' : ''} onclick="loadTransactions(${page + 1})">
            <i class="fas fa-chevron-left"></i>
        </button>
    `;
    
    container.innerHTML = paginationHTML;
}

/**
 * Load services for new service section
 */
async function loadServices() {
    try {
        if (currentServices.length === 0) {
            const response = await apiRequest('api/services.php');
            if (response && response.success) {
                currentServices = response.services || [];
            }
        }
        
        displayServicesCatalog();
    } catch (error) {
        console.error('Error loading services:', error);
        showNotification('حدث خطأ في تحميل الخدمات', 'error');
    }
}

/**
 * Display services catalog
 */
function displayServicesCatalog() {
    const container = document.getElementById('servicesCatalog');
    if (!container) return;
    
    container.innerHTML = currentServices.map(service => `
        <div class="service-card-large" onclick="startNewService(${service.service_id})">
            <div class="service-icon">
                <i class="${getServiceIcon(service.service_name)}"></i>
            </div>
            <div class="service-name">${service.service_name}</div>
            <div class="service-description">${service.service_description || ''}</div>
            <button class="start-service-btn">
                <i class="fas fa-play"></i>
                ابدأ الآن
            </button>
        </div>
    `).join('');
}

/**
 * Load notifications
 */
async function loadNotifications() {
    try {
        // This would be implemented with a notifications API
        // For now, we'll show a placeholder
        const container = document.getElementById('notificationsList');
        if (container) {
            container.innerHTML = `
                <div class="notification-item">
                    <div class="notification-header">
                        <div class="notification-title">مرحباً بك في النظام</div>
                        <div class="notification-time">منذ يوم واحد</div>
                    </div>
                    <div class="notification-message">
                        تم إنشاء حسابك بنجاح. يمكنك الآن تقديم طلباتك والاستفادة من جميع الخدمات المتاحة.
                    </div>
                </div>
            `;
        }
        
        // Update notification count
        document.getElementById('notificationCount').textContent = '1';
    } catch (error) {
        console.error('Error loading notifications:', error);
    }
}

/**
 * Load profile data
 */
function loadProfile() {
    if (!currentUser) return;
    
    // Fill profile form
    document.getElementById('profileNationalId').value = currentUser.national_id || '';
    document.getElementById('profileFullName').value = currentUser.full_name || '';
    document.getElementById('profilePhone').value = currentUser.phone_number || '';
    document.getElementById('profileEmail').value = currentUser.email || '';
}

/**
 * Handle transaction search
 */
function handleTransactionSearch() {
    currentPage = 1;
    loadTransactions(currentPage);
}

/**
 * Handle status filter
 */
function handleStatusFilter() {
    currentPage = 1;
    loadTransactions(currentPage);
}

/**
 * Handle profile update
 */
async function handleProfileUpdate(e) {
    e.preventDefault();
    
    const formData = {
        full_name: document.getElementById('profileFullName').value,
        phone_number: document.getElementById('profilePhone').value,
        email: document.getElementById('profileEmail').value
    };
    
    try {
        const response = await apiRequest('api/profile.php', {
            method: 'PUT',
            body: JSON.stringify(formData)
        });
        
        if (response && response.success) {
            showNotification('تم تحديث الملف الشخصي بنجاح', 'success');
            
            // Update current user data
            currentUser = { ...currentUser, ...formData };
            localStorage.setItem('user_data', JSON.stringify(currentUser));
            
            // Update display
            document.getElementById('userName').textContent = currentUser.full_name;
        } else {
            showNotification(response?.message || 'حدث خطأ في التحديث', 'error');
        }
    } catch (error) {
        console.error('Error updating profile:', error);
        showNotification('حدث خطأ في التحديث', 'error');
    }
}

/**
 * Handle password change
 */
async function handlePasswordChange(e) {
    e.preventDefault();
    
    const currentPassword = document.getElementById('currentPassword').value;
    const newPassword = document.getElementById('newPassword').value;
    const confirmPassword = document.getElementById('confirmNewPassword').value;
    
    if (newPassword !== confirmPassword) {
        showNotification('كلمة المرور الجديدة وتأكيدها غير متطابقتان', 'error');
        return;
    }
    
    if (newPassword.length < 8) {
        showNotification('كلمة المرور يجب أن تكون 8 أحرف على الأقل', 'error');
        return;
    }
    
    try {
        const response = await apiRequest('api/change-password.php', {
            method: 'POST',
            body: JSON.stringify({
                current_password: currentPassword,
                new_password: newPassword
            })
        });
        
        if (response && response.success) {
            showNotification('تم تغيير كلمة المرور بنجاح', 'success');
            document.getElementById('passwordForm').reset();
        } else {
            showNotification(response?.message || 'حدث خطأ في تغيير كلمة المرور', 'error');
        }
    } catch (error) {
        console.error('Error changing password:', error);
        showNotification('حدث خطأ في تغيير كلمة المرور', 'error');
    }
}

/**
 * View transaction details
 */
async function viewTransactionDetails(transactionId) {
    try {
        const response = await apiRequest(`api/transaction-details.php?id=${transactionId}`);
        
        if (response && response.success) {
            displayTransactionModal(response.transaction);
        } else {
            showNotification('حدث خطأ في تحميل تفاصيل المعاملة', 'error');
        }
    } catch (error) {
        console.error('Error loading transaction details:', error);
        showNotification('حدث خطأ في تحميل تفاصيل المعاملة', 'error');
    }
}

/**
 * Display transaction modal
 */
function displayTransactionModal(transaction) {
    const modal = document.getElementById('transactionModal');
    const modalBody = document.getElementById('transactionModalBody');
    
    if (!modal || !modalBody) return;
    
    modalBody.innerHTML = `
        <div class="transaction-details">
            <div class="detail-section">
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
                        <label>الحالة الحالية:</label>
                        <span class="transaction-status ${getStatusClass(transaction.status)}">
                            ${getStatusText(transaction.status)}
                        </span>
                    </div>
                </div>
            </div>
            
            <div class="detail-section">
                <h4>سجل تدفق العمل</h4>
                <div class="workflow-log">
                    ${transaction.workflow_log ? transaction.workflow_log.map(log => `
                        <div class="log-item">
                            <div class="log-date">${formatDateTime(log.action_date)}</div>
                            <div class="log-description">${log.action_description}</div>
                        </div>
                    `).join('') : '<p>لا توجد سجلات متاحة</p>'}
                </div>
            </div>
        </div>
    `;
    
    modal.classList.add('active');
}

/**
 * Close transaction modal
 */
function closeTransactionModal() {
    const modal = document.getElementById('transactionModal');
    if (modal) {
        modal.classList.remove('active');
    }
}

/**
 * Start new service
 */
function startNewService(serviceId) {
    // This would redirect to a service-specific form
    showNotification(`سيتم توجيهك لنموذج الخدمة رقم ${serviceId}`, 'info');
}

/**
 * Mark all notifications as read
 */
function markAllNotificationsRead() {
    document.getElementById('notificationCount').textContent = '0';
    showNotification('تم تحديد جميع الإشعارات كمقروءة', 'success');
}

/**
 * Utility functions
 */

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

function getServiceIcon(serviceName) {
    const icons = {
        'خدمة هندسية': 'fas fa-drafting-compass',
        'خدمة عقارية': 'fas fa-building',
        'خدمة تجارية': 'fas fa-store',
        'خدمة إدارية': 'fas fa-clipboard-list',
        'خدمة مالية': 'fas fa-coins'
    };
    return icons[serviceName] || 'fas fa-cog';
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
    
    // Add to page
    document.body.appendChild(notification);
    
    // Show notification
    setTimeout(() => notification.classList.add('show'), 100);
    
    // Auto remove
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

// Close modal when clicking outside
document.addEventListener('click', function(e) {
    const modal = document.getElementById('transactionModal');
    if (modal && e.target === modal) {
        closeTransactionModal();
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
