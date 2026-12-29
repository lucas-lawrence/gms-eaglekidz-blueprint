const LanguagesController = {
  /** Remembers the language of a page that was just opened from a language link. */
  save(request) {
    const user = APP.requireUser === false ? null : currentUser_();
    saveLanguage_(request.params.language, user);
    return { message: '' };
  },
};
