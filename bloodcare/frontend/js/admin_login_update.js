// CSS styling changes inside the JS file when switching tabs
document.addEventListener('DOMContentLoaded', () => {
    const loginTab = document.getElementById('login-tab');
    const registerTab = document.getElementById('register-tab');

    // Simple styling toggle for tabs to mimic Bootstrap behavior closely
    loginTab.addEventListener('click', () => {
        loginTab.classList.replace('text-muted', 'text-dark');
        loginTab.classList.add('border-bottom', 'border-danger', 'border-3');

        registerTab.classList.replace('text-dark', 'text-muted');
        registerTab.classList.remove('border-bottom', 'border-danger', 'border-3');
    });

    registerTab.addEventListener('click', () => {
        registerTab.classList.replace('text-muted', 'text-dark');
        registerTab.classList.add('border-bottom', 'border-danger', 'border-3');

        loginTab.classList.replace('text-dark', 'text-muted');
        loginTab.classList.remove('border-bottom', 'border-danger', 'border-3');
    });
});
