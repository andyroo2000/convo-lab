# Web review audio exposure

Rotating review playback writes an immutable, account-scoped localStorage receipt before invoking the player. Each playback has a new ID and actual millisecond timestamp. Per-receipt keys avoid overwriting another tab's queued audio. Preparing or downloading audio records nothing.

Upload begins without awaiting the network, preserving the browser's playback gesture. Before the next begin/reveal/grade action, the queue must drain successfully. Network errors keep the receipt, and the review's existing retry action retries the same audio and grading identities. Account changes or unmounts leave unacknowledged work with its original account. Damaged or unavailable storage fails closed.

Tracked players use the explicit playback button so native media controls cannot bypass receipt creation. Ordinary players retain their controls. The frozen card determines prompt versus answer playback; the server verifies media and reveal requirements.

This covers playback inside rotating reviews. Context-editor/source audition exposure and broader lesson integration follow separately.
