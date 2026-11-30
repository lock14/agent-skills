## Summary

Documented complexity guarantees across the collection packages lacked automated checks, leaving edge-case operations scaling with allocated capacity. This change fixes those regressions and adds complexity suites.

- **Production complexity fixes**: Scope `BitSet` active-word scans and `Clear` to `maxWordInUse` instead of full capacity, and scope `ArrayDeque.Clear` pointer zeroing to active slots rather than unused slice capacity. Reset `LabeledGraph.Clear` and `Graph.Clear` vertex maps in constant time, iterate the smaller map in `HashSet.RetainAll`, and track iterator depth on `TreeSet` for single-pass bulk insertion.

## Verification

- [x] Ran unit tests across all packages.
