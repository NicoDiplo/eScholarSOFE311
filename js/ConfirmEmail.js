// Confirm-email page: sends the 6-digit code to the server and handles "Resend".
// The two URLs below are placeholders until the backend exists.
(function () {
    const VERIFY_URL = '/api/verify-email';
    const RESEND_URL = '/api/resend-code';
    const COOLDOWN_SECONDS = 60;

    const form = document.getElementById('confirmForm');
    const codeInput = document.getElementById('code');
    const message = document.getElementById('formError');
    const resendButton = document.getElementById('resendButton');
    const emailText = document.getElementById('emailText');

    // Register redirects here as ConfirmEmail.html?email=student@example.com
    const email = new URLSearchParams(window.location.search).get('email') || '';
    if (email) emailText.textContent = email;

    function showMessage(text) {
        message.textContent = text;
    }

    async function post(url, body) {
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
        });
        let data = {};
        try { data = await response.json(); } catch (e) { /* no JSON body */ }
        return { ok: response.ok, data };
    }

    // Keep only digits while typing
    codeInput.addEventListener('input', () => {
        codeInput.value = codeInput.value.replace(/\D/g, '').slice(0, 6);
    });

    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        showMessage('');

        if (!email) {
            showMessage('Missing email address. Please register again.');
            return;
        }
        if (!/^[0-9]{6}$/.test(codeInput.value)) {
            showMessage('Enter the 6-digit code.');
            return;
        }

        try {
            const { ok, data } = await post(VERIFY_URL, { email, code: codeInput.value });
            if (ok) {
                window.location.href = 'Login.html?confirmed=1';
            } else {
                showMessage(data.message || 'That code is incorrect or has expired.');
            }
        } catch (error) {
            showMessage('Could not reach the server. Please try again.');
        }
    });

    // Resend with a cooldown so the button can't be spammed
    let cooldownTimer = null;

    function startCooldown() {
        let remaining = COOLDOWN_SECONDS;
        resendButton.style.pointerEvents = 'none';
        resendButton.textContent = `Resend code (${remaining}s)`;
        cooldownTimer = setInterval(() => {
            remaining -= 1;
            if (remaining <= 0) {
                clearInterval(cooldownTimer);
                resendButton.style.pointerEvents = '';
                resendButton.textContent = 'Resend code';
            } else {
                resendButton.textContent = `Resend code (${remaining}s)`;
            }
        }, 1000);
    }

    resendButton.addEventListener('click', async (event) => {
        event.preventDefault();
        showMessage('');
        if (!email) {
            showMessage('Missing email address. Please register again.');
            return;
        }
        try {
            const { ok, data } = await post(RESEND_URL, { email });
            if (ok) {
                showMessage('A new code was sent. Check your inbox.');
                startCooldown();
            } else {
                showMessage(data.message || 'Could not resend the code. Try again later.');
            }
        } catch (error) {
            showMessage('Could not reach the server. Please try again.');
        }
    });
})();