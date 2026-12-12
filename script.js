// Replace this with your deployed Express server's HTTPS address.
const REFERRAL_API_ORIGIN = 'https://your-referral-backend.example.com';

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

const referralParams = new URLSearchParams(window.location.search);
const referralCode = referralParams.get('ref');
const referralCategory = referralParams.get('ref_category');

let submitted = false;
let referralReceipt = null;

function getServiceCategory(service) {
  const value = String(service ?? '').trim().toLowerCase();

  if (value === 'reporter' || value === 'reporter registration') {
    return 'reporter';
  }

  if (value === 'sabhasad' || value === 'sabhasad registration') {
    return 'sabhasad';
  }

  return null;
}

function addReferralToSubmission(submission) {
  const category = getServiceCategory(submission.get('service'));
  const candidateName = String(submission.get('name') ?? '').trim();

  if (
    !referralCode ||
    !/^[a-f0-9]{24}$/.test(referralCode) ||
    !category ||
    referralCategory !== category
  ) {
    return null;
  }

  // Reuse this receipt if the user retries on the same page.
  referralReceipt ??= crypto.randomUUID();

  submission.set('referral_receipt', referralReceipt);
  submission.set('referral_code', referralCode);
  submission.set('referral_category', category);

  return {
    code: referralCode,
    category,
    receiptId: referralReceipt,
    candidateName
  };
}

async function savePendingReferral(referral) {
  const url = new URL('/api/referrals/submit', REFERRAL_API_ORIGIN);

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(referral),
    signal: AbortSignal.timeout(10000)
  });

  if (!response.ok) {
    throw new Error(`Referral request failed (${response.status}).`);
  }
}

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

  submitButton.disabled = true;
  paymentResult.textContent = 'Submitting your details…';

  try {
    const submission = new FormData(registrationForm);
    const utr = referenceForm.elements.utr.value.trim();
    submission.set('utr', utr);

    // Send the same receipt with the registration and the referral.
    const referral = addReferralToSubmission(submission);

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

    const successMessage =
      'Details submitted successfully. Your payment reference is pending manual verification.';

    paymentResult.textContent = successMessage;

    // Save the pending referral after the registration request succeeds.
    if (referral) {
      try {
        await savePendingReferral(referral);

        paymentResult.textContent =
          `${successMessage} Referral receipt: ${referral.receiptId}.`;
      } catch (error) {
        console.error(error);

        paymentResult.textContent =
          `${successMessage} Referral tracking could not be confirmed. ` +
          `Keep referral receipt ${referral.receiptId} and your UTR. Do not pay again.`;
      }
    }
  } catch {
    paymentResult.textContent =
      'Submission could not be confirmed. Check your connection and keep your UTR. Do not pay again.';
  } finally {
    submitButton.disabled = submitted;
  }
});
