import { act } from '@testing-library/react'

// Answers for a fetch stub that let a test wait until the app has dealt with them, which a test needs
// before asserting that something did not happen: a fixed wait may end before the app is done.
function track() {
  let take!: () => void
  const taken = new Promise<void>((resolve) => (take = resolve))
  // The app handles an answer in microtasks, all run before the next timer; act then renders the result.
  const processed = () =>
    act(async () => {
      await taken
      await new Promise((resolve) => setTimeout(resolve))
    })
  return { take, processed }
}

// Taken when the app reads the body.
export function trackedResponse(body: unknown) {
  const { take, processed } = track()
  const response = {
    ok: true,
    status: 200,
    json: () => {
      take()
      return Promise.resolve(body)
    },
  } as Response
  return { response, processed }
}

// Taken when the app waits for the request that fails.
export function trackedFailure() {
  const { take, processed } = track()
  const failure = {
    then: (_resolve: unknown, reject: (reason: Error) => void) => {
      take()
      reject(new TypeError('Failed to fetch'))
    },
  } as PromiseLike<Response>
  return { failure, processed }
}
