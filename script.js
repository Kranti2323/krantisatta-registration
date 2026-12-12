const registrationForm = document.querySelector('#registration');
const paymentSection = document.querySelector('#payment');
const referenceForm = document.querySelector('#reference');
const paymentDialog = document.querySelector('#qr');

const title = document.querySelector('#title');
const review = document.querySelector('#review');
const payButton = document.querySelector('#pay');
const editButton = document.querySelector('#back');
const paymentResult = document.querySelector('#qr-result');
const submitButton = referenceForm.querySelector('button[type="submit"]');

let submitted = false;

registrationForm.addEventListener('submit', (event) => {
  event.preventDefault();

  const details = new FormData(registrationForm);
  review.textContent = [
    details.get('name'),
    details.get('service'),
    details.get('city'),
    details.get('state'),
    details.get('email')
  ].join(' · ');

  if (title) title.textContent = 'Review and pay';
  registrationForm.hidden = true;
  paymentSection.hidden = false;
  payButton.focus();
});

editButton.addEventListener('click', () => {
  paymentSection.hidden = true;
  registrationForm.hidden = false;

  if (title) title.textContent = 'Your details';
  registrationForm.elements.name.focus();
});

payButton.addEventListener('click', () => {
  if (!submitted) paymentResult.textContent = '';
  paymentDialog.showModal();
});

referenceForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (submitButton.disabled || submitted) return;

  const submission = new FormData(registrationForm);
  const utr = referenceForm.elements.utr.value.trim();
  submission.set('utr', utr);

  submitButton.disabled = true;
  paymentResult.textContent = 'Submitting your details…';

  try {
    const response = await fetch(registrationForm.action, {
      method: 'POST',
      headers: { Accept: 'application/json' },
      body: submission
    });

    if (!response.ok) {
      const result = await response.json().catch(() => null);
      const fieldErrors = Array.isArray(result?.errors)
        ? result.errors
            .map((error) => {
              if (!error?.message) return '';
              return error.field
                ? `${error.field}: ${error.message}`
                : error.message;
            })
            .filter(Boolean)
            .join(' · ')
        : '';

      const generalError = [result?.error, result?.message]
        .find((value) => typeof value === 'string' && value.trim());

      const reason = fieldErrors || generalError
        || 'Open DevTools → Network → mzerwqqk → Response for details.';

      paymentResult.textContent =
        `Submission failed (${response.status}). ${reason} ` +
        'Keep your UTR and do not pay again.';
      return;
    }

    submitted = true;
    editButton.disabled = true;
    paymentResult.textContent =
      'Details submitted successfully. Your payment reference is pending manual verification.';
  } catch {
    paymentResult.textContent =
      'Submission could not be confirmed. Check your connection and keep your UTR. Do not pay again.';
  } finally {
    submitButton.disabled = submitted;
  }
});
