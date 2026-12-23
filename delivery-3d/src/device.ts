export const TOUCH = matchMedia('(pointer:coarse)').matches && !matchMedia('(any-pointer:fine)').matches || location.hash === '#testtouch';
