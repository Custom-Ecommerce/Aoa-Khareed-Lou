// Team invitations, contact messages, support replies and the store broadcast. Moved from templates.ts (S13-B3); the texts are unchanged.

import type { TemplateDefinition, TemplateName } from './names';

export const TEAM_SUPPORT_TEMPLATES = {
  admin_invite: {
    variables: ['appName', 'customerName', 'actionLink', 'validFor'],
    subject: '{{appName}}: you have been invited',
    en: [
      'Hi {{customerName}},',
      '',
      'You have been invited to the {{appName}} console. Set your password with this link: {{actionLink}}',
      '',
      'The link works once and is valid for {{validFor}}.',
    ],
    ur: [
      '{{customerName}}، السلام علیکم،',
      'آپ کو {{appName}} کنسول کی دعوت دی گئی ہے۔ اس لنک سے اپنا پاس ورڈ بنائیں: {{actionLink}}',
      'یہ لنک ایک بار کام کرتا ہے اور {{validFor}} تک درست ہے۔',
    ],
    whatsapp: 'You are invited to {{appName}}. Set your password: {{actionLink}} (valid {{validFor}})\nآپ کو دعوت دی گئی ہے۔',
  },
  staff_invite: {
    variables: ['storeName', 'memberRole', 'invitedBy', 'actionLink', 'validFor'],
    subject: '{{invitedBy}} invited you to {{storeName}} on {{platformName}}',
    en: [
      'Hi,',
      '',
      '{{invitedBy}} invited you to join the team of {{storeName}} on {{platformName}} as {{memberRole}}.',
      '',
      'Accept the invitation: {{actionLink}}',
      '',
      'The link is valid for {{validFor}}. Sign in with, or create an account for, the email address this message was sent to. If you did not expect this, ignore it.',
    ],
    ur: [
      'السلام علیکم،',
      '{{invitedBy}} نے آپ کو {{storeName}} کی ٹیم میں {{memberRole}} کے طور پر شامل ہونے کی دعوت دی ہے۔',
      'دعوت قبول کریں: {{actionLink}}',
      'یہ لنک {{validFor}} تک درست ہے۔',
    ],
    whatsapp: '{{invitedBy}} invited you to {{storeName}} as {{memberRole}}: {{actionLink}} (valid {{validFor}})\nآپ کو ٹیم میں شامل ہونے کی دعوت دی گئی ہے۔',
  },
  staff_invite_accepted: {
    variables: ['storeName', 'memberName', 'memberRole', 'dashboardLink'],
    subject: '{{memberName}} joined {{storeName}}',
    en: [
      'Hi,',
      '',
      '{{memberName}} accepted your invitation and now works in {{storeName}} as {{memberRole}}.',
      '',
      'Manage your team: {{dashboardLink}}',
    ],
    ur: [
      'السلام علیکم،',
      '{{memberName}} نے آپ کی دعوت قبول کر لی ہے اور اب {{storeName}} میں {{memberRole}} کے طور پر کام کرتے ہیں۔',
      'ٹیم دیکھیں: {{dashboardLink}}',
    ],
    whatsapp: '{{memberName}} joined {{storeName}} as {{memberRole}}. {{dashboardLink}}\nنیا ٹیم ممبر شامل ہو گیا ہے۔',
  },
  staff_access_removed: {
    variables: ['storeName', 'memberName'],
    subject: 'Your access to {{storeName}} was removed',
    en: [
      'Hi {{memberName}},',
      '',
      'The owner of {{storeName}} removed your access to the store on {{platformName}}. You can no longer sign in to it.',
      '',
      'If you think this is a mistake, ask the store owner.',
    ],
    ur: [
      '{{memberName}}، السلام علیکم،',
      '{{storeName}} کے مالک نے {{platformName}} پر اس اسٹور تک آپ کی رسائی ختم کر دی ہے۔',
      'اگر یہ غلطی لگے تو اسٹور کے مالک سے پوچھیں۔',
    ],
    whatsapp: 'Your access to {{storeName}} was removed.\nآپ کی رسائی ختم کر دی گئی ہے۔',
  },
  contact_message_store: {
    variables: ['storeName', 'contactName', 'contactEmail', 'contactPhone', 'contactMessage', 'dashboardLink'],
    subject: '{{storeName}}: a new message from {{contactName}}',
    en: [
      '{{contactName}} wrote to {{storeName}} from the contact form.',
      '',
      'Email: {{contactEmail}}',
      'Phone: {{contactPhone}}',
      '',
      '{{contactMessage}}',
      '',
      'Read it and answer from your inbox: {{dashboardLink}}',
    ],
    ur: [
      '{{contactName}} نے {{storeName}} کو رابطہ فارم سے پیغام بھیجا ہے۔',
      'ای میل: {{contactEmail}}',
      'فون: {{contactPhone}}',
      'اپنے ان باکس میں پیغام پڑھیں اور جواب دیں: {{dashboardLink}}',
    ],
    whatsapp: 'New message from {{contactName}} for {{storeName}}. Open your inbox: {{dashboardLink}}\nنیا پیغام موصول ہوا ہے۔',
  },
  contact_message_platform: {
    variables: ['contactName', 'contactEmail', 'contactMessage'],
    subject: '{{platformName}} contact form: {{contactName}}',
    en: [
      '{{contactName}} ({{contactEmail}}) wrote through the contact form.',
      '',
      '{{contactMessage}}',
      '',
      'The message is also in the admin console under Contact messages.',
    ],
    ur: [
      '{{contactName}} ({{contactEmail}}) نے رابطہ فارم سے پیغام بھیجا ہے۔',
      'پیغام ایڈمن کنسول میں رابطہ پیغامات کے تحت بھی موجود ہے۔',
    ],
    whatsapp: 'Contact form: {{contactName}} ({{contactEmail}}) wrote to {{platformName}}.\nنیا رابطہ پیغام۔',
  },
  contact_reply: {
    variables: ['storeName', 'contactName', 'replyText'],
    subject: '{{storeName}} answered your message',
    en: [
      'Hi {{contactName}},',
      '',
      '{{storeName}} answered your message:',
      '',
      '{{replyText}}',
    ],
    ur: [
      '{{contactName}}، السلام علیکم،',
      '{{storeName}} نے آپ کے پیغام کا جواب دیا ہے۔',
    ],
    whatsapp: '{{storeName}}: {{replyText}}\nآپ کے پیغام کا جواب۔',
  },
  ticket_admin_reply: {
    variables: ['customerName', 'ticketSubject', 'replyText', 'dashboardLink'],
    subject: '{{platformName}} support answered: {{ticketSubject}}',
    en: [
      'Hi {{customerName}},',
      '',
      '{{platformName}} support answered your ticket "{{ticketSubject}}":',
      '',
      '{{replyText}}',
      '',
      'Open the ticket: {{dashboardLink}}',
    ],
    ur: [
      '{{customerName}}، السلام علیکم،',
      '{{platformName}} سپورٹ نے آپ کے ٹکٹ "{{ticketSubject}}" کا جواب دیا ہے۔',
      'ٹکٹ کھولیں: {{dashboardLink}}',
    ],
    whatsapp: 'Support answered "{{ticketSubject}}": {{replyText}}\nسپورٹ کا جواب۔',
  },
  broadcast: {
    variables: ['storeName', 'broadcastSubject', 'broadcastMessage', 'emailFooter', 'unsubscribeLink'],
    subject: '{{broadcastSubject}}',
    en: [
      '{{broadcastMessage}}',
      '',
      '{{emailFooter}}',
      '',
      'You get this email because you ordered from {{storeName}}. To stop receiving these emails: {{unsubscribeLink}}',
    ],
    ur: [
      'یہ پیغام {{storeName}} کی طرف سے ہے، کیونکہ آپ نے وہاں سے آرڈر کیا تھا۔',
      'ایسی ای میلز بند کرنے کے لیے یہ لنک کھولیں: {{unsubscribeLink}}',
    ],
    whatsapp: '{{broadcastMessage}}\n{{storeName}}',
  },
} satisfies Partial<Record<TemplateName, TemplateDefinition>>;
