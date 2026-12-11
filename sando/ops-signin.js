document.getElementById('ops-continue').addEventListener('click', async (event) => {
  const button = event.currentTarget;
  const status = document.getElementById('ops-status');
  button.disabled = true;
  status.textContent = 'Checking access…';
  try {
    const token = await window.FTN.Auth.getAccessToken();
    if (!token) {
      location.assign('/account/?return=%2Fsando%2Fops%2F');
      return;
    }
    const result = await fetch('/sando/ops/session', { method: 'POST', headers: { Authorization: 'Bearer ' + token } });
    if (result.ok) {
      location.reload();
      return;
    }
    status.textContent = result.status === 403
      ? 'This FTN Account is not on the dashboard access list. Use the sign-in link to switch accounts.'
      : 'Dashboard sign-in is temporarily unavailable. Sign in again or try in a moment.';
  } catch {
    status.textContent = 'Dashboard sign-in is temporarily unavailable. Try again in a moment.';
  } finally {
    button.disabled = false;
  }
});
