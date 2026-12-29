/**
 * The only code that sends email. Google asks for permission to send email if
 * any file uses MailApp, so delete this file if APP.signIn is 'google'.
 */
function canSendEmail_() {
  return MailApp.getRemainingDailyQuota() > 0;
}

/** Sends as the account the app runs as. */
function sendEmail_({ to, subject, body }) {
  MailApp.sendEmail({ to, name: APP.name, subject, body });
}
