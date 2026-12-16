// debounce(fn, ms): calls fn only after it has stopped being called for `ms` milliseconds.
export function debounce(fn, ms = 500) {
  let timer
  return (...args) => {
    clearTimeout(timer)
    timer = setTimeout(() => fn(...args), ms)
  }
}
