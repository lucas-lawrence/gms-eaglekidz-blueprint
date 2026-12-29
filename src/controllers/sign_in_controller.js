/** Used only with APP.signIn: 'email_code'. */
const SignInController = {
  /** Shown instead of any page until the visitor signs in, and to add another account. */
  index() {
    if (!usesEmailCode_()) return render_('errors/not_found', { title: 'Page not found' });
    const pending = pendingCode_(visitorKey_());
    return render_('sign_in/index', {
      title: 'Sign in',
      sentTo: pending ? pending.email : '',
      user: currentRequest_.user,
      accounts: otherAccounts_(currentRequest_.user),
    });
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

  /** Changes to an account the visitor signed in to before. */
  switchTo(request) {
    checkEmailCodeIsOn_();
    switchAccount_(request.params.id);
    return { message: 'Account changed.', links: [{ label: 'Open the app', url: urlFor_(DEFAULT_PAGE) }] };
  },

  signOut() {
    checkEmailCodeIsOn_();
    signOut_();
    return { message: 'You are signed out.', links: [{ label: 'Continue', url: urlFor_(DEFAULT_PAGE) }] };
  },
};

function checkEmailCodeIsOn_() {
  if (!usesEmailCode_()) throw refusal_('This app does not use sign-in codes.');
}
