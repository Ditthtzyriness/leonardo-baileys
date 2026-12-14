export function compose(middleware) {
  if (!Array.isArray(middleware) || middleware.some(fn => typeof fn !== 'function')) throw new TypeError('middleware must be an array of functions');
  return (context, terminal = async ctx => ctx) => {
    let last = -1;
    const dispatch = async i => {
      if (i <= last) throw new Error('next() called multiple times');
      last = i; const fn = middleware[i];
      if (!fn) return terminal(context);
      return fn(context, () => dispatch(i + 1));
    };
    return dispatch(0);
  };
}
