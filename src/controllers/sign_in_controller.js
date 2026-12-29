/** Used only with APP.signIn: 'email_code'. */
const SignInController = {
  /** Shown instead of any page until the visitor signs in. */
  index() {
    const pending = pendingCode_(visitorKey_());
    return render_('sign_in/index', { title: 'Sign in', sentTo: pending ? pending.email : '' });
  },

  send(request) {
    checkEmailCodeIsOn_();
    sendSignInCode_(request.params.email);
    return { message: 'Check your email.' };
  },

  check(request) {
    checkEmailCodeIsOn_();
    checkSignInCode_(request.params.code);
    return { message: 'You are signed in.', links: [{ label: 'Open the app', url: urlFor_(DEFAULT_PAGE) }] };
  },

  signOut() {
    checkEmailCodeIsOn_();
    signOut_();
    return { message: 'You are signed out.', links: [{ label: 'Sign in', url: urlFor_(DEFAULT_PAGE) }] };
  },
};

function checkEmailCodeIsOn_() {
  if (!usesEmailCode_()) throw refusal_('This app does not use sign-in codes.');
}
