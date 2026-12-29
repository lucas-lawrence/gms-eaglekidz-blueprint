const StyleguideController = {
  index(request) {
    return render_('styleguide/index', { title: t_('menu.styleguide') });
  },
};
