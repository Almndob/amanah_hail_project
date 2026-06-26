// Authentication JavaScript

// Toggle password visibility
function togglePassword() {
    const passwordInput = document.getElementById('password');
    const toggleIcon = document.getElementById('passwordToggleIcon');
    
    if (passwordInput.type === 'password') {
        passwordInput.type = 'text';
        toggleIcon.classList.remove('fa-eye');
        toggleIcon.classList.add('fa-eye-slash');
    } else {
        passwordInput.type = 'password';
        toggleIcon.classList.remove('fa-eye-slash');
        toggleIcon.classList.add('fa-eye');
    }
}

// Form validation
function validateLoginForm(formData) {
    const errors = [];
    
    if (!formData.identifier || formData.identifier.trim().length < 3) {
        errors.push('يرجى إدخال رقم الهوية أو اسم المستخدم صحيح');
    }
    
    if (!formData.password || formData.password.length < 6) {
        errors.push('كلمة المرور يجب أن تكون 6 أحرف على الأقل');
    }
    
    return errors;
}

function validateRegisterForm(formData) {
    const errors = [];
    
    // National ID validation (Saudi format)
    const nationalIdRegex = /^[12]\d{9}$/;
    if (!formData.national_id || !nationalIdRegex.test(formData.national_id)) {
        errors.push('رقم الهوية الوطنية غير صحيح');
    }
    
    if (!formData.full_name || formData.full_name.trim().length < 3) {
        errors.push('يرجى إدخال الاسم الكامل');
    }
    
    // Phone number validation (Saudi format)
    const phoneRegex = /^(05|5)\d{8}$/;
    if (!formData.phone_number || !phoneRegex.test(formData.phone_number.replace(/\s/g, ''))) {
        errors.push('رقم الجوال غير صحيح');
    }
    
    // Email validation (optional)
    if (formData.email && formData.email.trim()) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(formData.email)) {
            errors.push('البريد الإلكتروني غير صحيح');
        }
    }
    
    if (!formData.password || formData.password.length < 8) {
        errors.push('كلمة المرور يجب أن تكون 8 أحرف على الأقل');
    }
    
    if (formData.password !== formData.confirm_password) {
        errors.push('كلمة المرور وتأكيد كلمة المرور غير متطابقتان');
    }
    
    if (!formData.agree_terms) {
        errors.push('يجب الموافقة على الشروط والأحكام');
    }
    
    return errors;
}

// Show message
function showMessage(message, type = 'error') {
    // Remove existing messages
    const existingMessages = document.querySelectorAll('.message');
    existingMessages.forEach(msg => msg.remove());
    
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${type}`;
    messageDiv.textContent = message;
    
    const form = document.querySelector('.auth-form');
    form.insertBefore(messageDiv, form.firstChild);
    
    // Auto remove after 5 seconds
    setTimeout(() => {
        if (messageDiv.parentNode) {
            messageDiv.remove();
        }
    }, 5000);
}

// Set button loading state
function setButtonLoading(button, loading = true) {
    if (loading) {
        button.classList.add('loading');
        button.disabled = true;
    } else {
        button.classList.remove('loading');
        button.disabled = false;
    }
}

// Login form handler
document.addEventListener('DOMContentLoaded', function() {
    const loginForm = document.getElementById('loginForm');
    
    if (loginForm) {
        loginForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            
            const formData = {
                identifier: document.getElementById('identifier').value,
                password: document.getElementById('password').value,
                remember: document.getElementById('rememberMe').checked
            };
            
            const errors = validateLoginForm(formData);
            if (errors.length > 0) {
                showMessage(errors.join('\n'), 'error');
                return;
            }
            
            const submitButton = this.querySelector('button[type="submit"]');
            setButtonLoading(submitButton, true);
            
            try {
                const response = await fetch('api/login.php', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify(formData)
                });
                
                const result = await response.json();
                
                if (result.success) {
                    showMessage('تم تسجيل الدخول بنجاح', 'success');
                    
                    // Store user data
                    localStorage.setItem('user_token', result.token);
                    localStorage.setItem('user_data', JSON.stringify(result.user));
                    
                    // Redirect based on user type
                    setTimeout(() => {
                        switch(result.user.user_type) {
                            case 'citizen':
                                window.location.href = 'citizen-dashboard.html';
                                break;
                            case 'auditor':
                                window.location.href = 'auditor-dashboard.html';
                                break;
                            case 'specialist':
                                window.location.href = 'specialist-dashboard.html';
                                break;
                            case 'manager':
                                window.location.href = 'manager-dashboard.html';
                                break;
                            case 'admin':
                                window.location.href = 'admin-dashboard.html';
                                break;
                            default:
                                window.location.href = 'dashboard.html';
                        }
                    }, 1500);
                } else {
                    showMessage(result.message || 'خطأ في تسجيل الدخول', 'error');
                }
            } catch (error) {
                console.error('Login error:', error);
                showMessage('حدث خطأ في الاتصال. يرجى المحاولة مرة أخرى', 'error');
            } finally {
                setButtonLoading(submitButton, false);
            }
        });
    }
    
    // Register form handler
    const registerForm = document.getElementById('registerForm');
    
    if (registerForm) {
        registerForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            
            const formData = {
                national_id: document.getElementById('national_id').value,
                full_name: document.getElementById('full_name').value,
                phone_number: document.getElementById('phone_number').value,
                email: document.getElementById('email').value,
                password: document.getElementById('password').value,
                confirm_password: document.getElementById('confirm_password').value,
                agree_terms: document.getElementById('agree_terms').checked
            };
            
            const errors = validateRegisterForm(formData);
            if (errors.length > 0) {
                showMessage(errors.join('\n'), 'error');
                return;
            }
            
            const submitButton = this.querySelector('button[type="submit"]');
            setButtonLoading(submitButton, true);
            
            try {
                const response = await fetch('api/register.php', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify(formData)
                });
                
                const result = await response.json();
                
                if (result.success) {
                    showMessage('تم إنشاء الحساب بنجاح. يمكنك الآن تسجيل الدخول', 'success');
                    
                    setTimeout(() => {
                        window.location.href = 'login.html';
                    }, 2000);
                } else {
                    showMessage(result.message || 'خطأ في إنشاء الحساب', 'error');
                }
            } catch (error) {
                console.error('Registration error:', error);
                showMessage('حدث خطأ في الاتصال. يرجى المحاولة مرة أخرى', 'error');
            } finally {
                setButtonLoading(submitButton, false);
            }
        });
    }
});

// Check if user is already logged in
function checkAuthStatus() {
    const token = localStorage.getItem('user_token');
    const userData = localStorage.getItem('user_data');
    
    if (token && userData) {
        try {
            const user = JSON.parse(userData);
            // Redirect to appropriate dashboard if on login/register page
            if (window.location.pathname.includes('login.html') || 
                window.location.pathname.includes('register.html')) {
                
                switch(user.user_type) {
                    case 'citizen':
                        window.location.href = 'citizen-dashboard.html';
                        break;
                    case 'auditor':
                        window.location.href = 'auditor-dashboard.html';
                        break;
                    case 'specialist':
                        window.location.href = 'specialist-dashboard.html';
                        break;
                    case 'manager':
                        window.location.href = 'manager-dashboard.html';
                        break;
                    case 'admin':
                        window.location.href = 'admin-dashboard.html';
                        break;
                }
            }
        } catch (error) {
            // Invalid user data, clear storage
            localStorage.removeItem('user_token');
            localStorage.removeItem('user_data');
        }
    }
}

// Logout function
function logout() {
    localStorage.removeItem('user_token');
    localStorage.removeItem('user_data');
    window.location.href = 'login.html';
}

// Protect dashboard pages
function requireAuth() {
    const token = localStorage.getItem('user_token');
    if (!token) {
        window.location.href = 'login.html';
        return false;
    }
    return true;
}

// Get current user data
function getCurrentUser() {
    const userData = localStorage.getItem('user_data');
    if (userData) {
        try {
            return JSON.parse(userData);
        } catch (error) {
            return null;
        }
    }
    return null;
}

// API request helper with authentication
async function apiRequest(url, options = {}) {
    const token = localStorage.getItem('user_token');
    
    const defaultOptions = {
        headers: {
            'Content-Type': 'application/json',
            ...(token && { 'Authorization': `Bearer ${token}` })
        }
    };
    
    const mergedOptions = {
        ...defaultOptions,
        ...options,
        headers: {
            ...defaultOptions.headers,
            ...options.headers
        }
    };
    
    try {
        const response = await fetch(url, mergedOptions);
        
        if (response.status === 401) {
            // Unauthorized, redirect to login
            logout();
            return null;
        }
        
        return await response.json();
    } catch (error) {
        console.error('API request error:', error);
        throw error;
    }
}

// Initialize auth check on page load
document.addEventListener('DOMContentLoaded', checkAuthStatus);
