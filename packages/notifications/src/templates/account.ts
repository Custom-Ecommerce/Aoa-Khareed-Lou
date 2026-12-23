// Account, email-address and store-status messages. Moved from templates.ts (S13-B3); the texts are unchanged.

import type { TemplateDefinition, TemplateName } from './names';

export const ACCOUNT_TEMPLATES = {
  password_reset: {
    variables: ['appName', 'customerName', 'actionLink', 'validFor'],
    subject: '{{appName}}: reset your password',
    en: [
      'Hi {{customerName}},',
      '',
      'Someone asked to reset the password of your {{appName}} account. Open this link to choose a new one:',
      '{{actionLink}}',
      '',
      'The link works once and for {{validFor}}. If you did not ask for it, ignore this email: your password stays as it is.',
    ],
    ur: [
      '{{customerName}}، السلام علیکم،',
      'آپ کے {{appName}} اکاؤنٹ کا پاس ورڈ بدلنے کی درخواست آئی ہے۔ نیا پاس ورڈ رکھنے کے لیے یہ لنک کھولیں:',
      '{{actionLink}}',
      'یہ لنک صرف ایک بار اور {{validFor}} تک چلے گا۔ اگر یہ درخواست آپ نے نہیں کی تو اس ای میل کو نظر انداز کریں۔',
    ],
    whatsapp: 'Reset your {{appName}} password: {{actionLink}}\nپاس ورڈ بدلنے کا لنک: {{actionLink}}',
  },
  password_changed: {
    variables: ['appName', 'customerName', 'actionLink'],
    subject: '{{appName}}: your password was changed',
    en: [
      'Hi {{customerName}},',
      '',
      'The password of your {{appName}} account was just changed, and every other device was signed out.',
      '',
      'If this was not you, reset your password now: {{actionLink}}',
    ],
    ur: [
      '{{customerName}}، السلام علیکم،',
      'آپ کے {{appName}} اکاؤنٹ کا پاس ورڈ ابھی بدلا گیا ہے اور باقی تمام ڈیوائسز سے سائن آؤٹ کر دیا گیا ہے۔',
      'اگر یہ آپ نے نہیں کیا تو ابھی پاس ورڈ بدلیں: {{actionLink}}',
    ],
    whatsapp: 'Your {{appName}} password was changed. Not you? {{actionLink}}\nآپ کا پاس ورڈ بدل دیا گیا ہے۔',
  },
  email_verify: {
    variables: ['appName', 'customerName', 'actionLink', 'validFor'],
    subject: '{{appName}}: confirm your email address',
    en: [
      'Hi {{customerName}},',
      '',
      'Welcome to {{appName}}. Confirm your email address to put your store live and to receive payouts:',
      '{{actionLink}}',
      '',
      'The link works once and for {{validFor}}.',
    ],
    ur: [
      '{{customerName}}، السلام علیکم،',
      '{{appName}} میں خوش آمدید۔ اپنا اسٹور لائیو کرنے اور ادائیگیاں وصول کرنے کے لیے اپنا ای میل کنفرم کریں:',
      '{{actionLink}}',
      'یہ لنک صرف ایک بار اور {{validFor}} تک چلے گا۔',
    ],
    whatsapp: 'Confirm your {{appName}} email: {{actionLink}}\nاپنا ای میل کنفرم کریں: {{actionLink}}',
  },
  email_change_verify: {
    variables: ['appName', 'customerName', 'newEmail', 'actionLink', 'validFor'],
    subject: '{{appName}}: confirm your new email address',
    en: [
      'Hi {{customerName}},',
      '',
      'You asked to sign in to {{appName}} with {{newEmail}} from now on. Open this link to confirm it:',
      '{{actionLink}}',
      '',
      'Until you do, your old email stays your login. The link works once and for {{validFor}}.',
    ],
    ur: [
      '{{customerName}}، السلام علیکم،',
      'آپ نے {{appName}} میں آئندہ {{newEmail}} سے سائن اِن کرنے کی درخواست کی ہے۔ کنفرم کرنے کے لیے یہ لنک کھولیں:',
      '{{actionLink}}',
      'جب تک آپ کنفرم نہیں کرتے، پرانا ای میل ہی آپ کا لاگ اِن رہے گا۔ یہ لنک صرف ایک بار اور {{validFor}} تک چلے گا۔',
    ],
    whatsapp: 'Confirm {{newEmail}} for {{appName}}: {{actionLink}}\nنیا ای میل کنفرم کریں: {{actionLink}}',
  },
  store_live: {
    variables: ['storeName', 'storefrontLink', 'dashboardLink'],
    subject: '{{storeName}} is live',
    en: [
      'Congratulations! {{storeName}} is now live and open to shoppers.',
      '',
      'Your store: {{storefrontLink}}',
      'Your dashboard: {{dashboardLink}}',
    ],
    ur: [
      'مبارک ہو! {{storeName}} اب لائیو ہے اور خریداروں کے لیے کھلا ہے۔',
      'آپ کا اسٹور: {{storefrontLink}}',
      'آپ کا ڈیش بورڈ: {{dashboardLink}}',
    ],
    whatsapp: '{{storeName}} is live: {{storefrontLink}}\nآپ کا اسٹور لائیو ہو گیا ہے۔',
  },
  store_paused: {
    variables: ['storeName', 'suspensionReason'],
    subject: '{{storeName}} was paused',
    en: [
      'Your store {{storeName}} was paused by the {{platformName}} team. Shoppers cannot open it or place orders until it is switched on again.',
      '',
      'Reason: {{suspensionReason}}',
      '',
      'Your products, orders and settings are all kept. Reply to this email if you think this is a mistake.',
    ],
    ur: [
      'آپ کا اسٹور {{storeName}} {{platformName}} ٹیم نے روک دیا ہے۔ دوبارہ چالو ہونے تک خریدار اسے کھول نہیں سکتے اور آرڈر نہیں دے سکتے۔',
      'وجہ: {{suspensionReason}}',
      'آپ کی مصنوعات، آرڈرز اور سیٹنگز محفوظ ہیں۔ اگر آپ کو لگتا ہے کہ یہ غلطی ہے تو اس ای میل کا جواب دیں۔',
    ],
    whatsapp: 'Your store {{storeName}} was paused: {{suspensionReason}}\nآپ کا اسٹور روک دیا گیا ہے۔',
  },
  account_suspended: {
    variables: ['appName', 'customerName', 'suspensionReason'],
    subject: '{{appName}}: your account was suspended',
    en: [
      'Hi {{customerName}},',
      '',
      'Your {{appName}} account was suspended by our team. While it is suspended you cannot sign in or change your stores.',
      '',
      'Reason: {{suspensionReason}}',
      '',
      'Your storefront stays online unless a store itself was taken down. Reply to this email if you think this is a mistake.',
    ],
    ur: [
      '{{customerName}}، السلام علیکم،',
      'آپ کا {{appName}} اکاؤنٹ ہماری ٹیم نے معطل کر دیا ہے۔ معطلی کے دوران آپ سائن اِن نہیں کر سکتے اور اپنے اسٹورز میں تبدیلی نہیں کر سکتے۔',
      'وجہ: {{suspensionReason}}',
      'جب تک کسی اسٹور کو خود بند نہ کیا جائے، آپ کا اسٹور آن لائن رہتا ہے۔ اگر آپ کو لگتا ہے کہ یہ غلطی ہے تو اس ای میل کا جواب دیں۔',
    ],
    whatsapp: 'Your {{appName}} account was suspended: {{suspensionReason}}\nآپ کا اکاؤنٹ معطل کر دیا گیا ہے۔',
  },
  account_reactivated: {
    variables: ['appName', 'customerName'],
    subject: '{{appName}}: your account is active again',
    en: ['Hi {{customerName}},', '', 'Your {{appName}} account is active again. You can sign in and manage your stores as before.'],
    ur: ['{{customerName}}، السلام علیکم،', 'آپ کا {{appName}} اکاؤنٹ دوبارہ فعال ہو گیا ہے۔ آپ پہلے کی طرح سائن اِن کر کے اپنے اسٹورز چلا سکتے ہیں۔'],
    whatsapp: 'Your {{appName}} account is active again.\nآپ کا اکاؤنٹ دوبارہ فعال ہو گیا ہے۔',
  },
} satisfies Partial<Record<TemplateName, TemplateDefinition>>;
