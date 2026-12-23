import assert from 'node:assert/strict';
import test from 'node:test';
import { translate } from './i18n.ts';

const imageUploadMessages = [
  'The image is too large. Maximum allowed size is 5 MB.',
  'The image upload was interrupted. Please try again.',
  'No image file was received.',
  'The server cannot accept uploads right now because the temporary upload folder is missing.',
  'The server could not save the uploaded image. Please try again.',
  'The image upload was blocked by a server restriction.',
  'The image could not be uploaded. Please try again.',
];

test('image upload failure messages are translated to Bangla', () => {
  for (const message of imageUploadMessages) {
    assert.notEqual(translate('bn', message), message, `Missing Bangla translation for: ${message}`);
  }
});
