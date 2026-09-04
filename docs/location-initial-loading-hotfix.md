# Location initial loading hotfix

- First nearby-branches query for a saved/selected location starts immediately.
- The 650 ms debounce remains for subsequent radius/location changes.
- Existing branch results remain visible while a refresh is in progress.
- The initial count shows an ellipsis instead of a misleading zero while the first response is loading.
- No additional branch API call sites were introduced.
