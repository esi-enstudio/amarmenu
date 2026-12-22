export function lockFormAfterFirstSubmit(
  form: EventTarget,
  button: Pick<HTMLButtonElement, 'disabled'>,
  onFirstSubmit: () => void,
): () => void {
  let isSubmitting = false;
  const initiallyDisabled = button.disabled;

  form.addEventListener('submit', (event) => {
    if (isSubmitting) {
      event.preventDefault();
      return;
    }

    isSubmitting = true;
    button.disabled = true;
    onFirstSubmit();
  });

  return () => {
    isSubmitting = false;
    button.disabled = initiallyDisabled;
  };
}
