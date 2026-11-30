# Changelog

## 0.1.0

- A persistent bar whose center morphs from one section of the app to the next, in the batch of the router's own transitions.
- A section finds its pathnames by segments, with `:name` and `*rest` written as the router writes them; the most specific section wins.
- A title may be a function of the params of the route, and `retitle()` resolves it again without a navigation.
