# Contract Design: Questions

This stage asks no questions. Its limit is 1, and the team's question script lists none for it.

The brief and the earlier answers already settle every point:
- **Public API:** there is none. The app runs only on the local machine, and only its own screens call the server.
- **Mechanism:** the screens call the server over HTTP with JSON. Live updates use Server-Sent Events. U4 reaches U1's server components through in-process calls.
- **Ownership:** U1 owns the contracts. U4 owns the Billing calls.
- **Versioning:** changes are additive only.
- **Failures:** there is one error shape, and placing an order is retry-safe through its key. The live stream reconnects by itself and catches up.
