/** Used only with APP.signIn: 'email_code'. */
const SignInController = {
  /** Shown instead of any page until the visitor signs in, and to add another account. */
  index() {
    if (!usesEmailCode_()) return render_('errors/not_found', { title: t_('errors.notFound') });
    const pending = pendingCode_(visitorKey_());
    return render_('sign_in/index', {
      title: t_('signIn.title'),
      sentTo: pending ? pending.email : '',
      user: currentRequest_.user,
      accounts: otherAccounts_(currentRequest_.user),
    });
  },

  send(request) {
    checkEmailCodeIsOn_();
    sendSignInCode_(request.params.email);
    return { message: t_('signIn.checkEmail') };
  },

  check(request) {
    checkEmailCodeIsOn_();
    checkSignInCode_(request.params.code);
    return { message: t_('signIn.done'), links: [{ label: t_('common.openApp'), url: urlFor_(DEFAULT_PAGE) }] };
  },

  /** Changes to an account the visitor signed in to before. */
  switchTo(request) {
    checkEmailCodeIsOn_();
    switchAccount_(request.params.id);
    return { message: t_('accounts.changed'), links: [{ label: t_('common.openApp'), url: urlFor_(DEFAULT_PAGE) }] };
  },

  signOut() {
    checkEmailCodeIsOn_();
    signOut_();
    return { message: t_('accounts.signedOut'), links: [{ label: t_('common.continue'), url: urlFor_(DEFAULT_PAGE) }] };
  },
};

function checkEmailCodeIsOn_() {
  if (!usesEmailCode_()) throw refusal_(t_('signIn.notUsed'));
}
