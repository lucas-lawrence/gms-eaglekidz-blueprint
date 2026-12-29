const HomeController = {
  index(request) {
    return render_('home/index', { title: t_('menu.home'), user: request.user, hasAccess: access_().isLeader });
  },
};
