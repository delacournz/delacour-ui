import type { Ref } from "react";

type RefCleanup = () => void;

/**
 * Fans a single node out to several refs.
 *
 * React 19 lets a callback ref return a cleanup function. When any of the given
 * refs does, the composed ref returns a cleanup of its own — and React then never
 * calls it with `null`, so that cleanup detaches every ref itself: it runs each
 * child cleanup, calls the other callback refs with `null` and nulls out every
 * object ref.
 */
export function composeRefs<T>(...refs: (Ref<T> | undefined)[]): (node: T | null) => RefCleanup | undefined {
	return (node) => {
		const detachers: RefCleanup[] = [];
		let hasCleanup = false;

		for (const ref of refs) {
			if (!ref) continue;

			if (typeof ref === "function") {
				const cleanup = ref(node);
				if (typeof cleanup === "function") {
					hasCleanup = true;
					detachers.push(cleanup);
				} else {
					detachers.push(() => {
						ref(null);
					});
				}
				continue;
			}

			ref.current = node;
			detachers.push(() => {
				ref.current = null;
			});
		}

		if (!hasCleanup) return undefined;

		return () => {
			for (const detach of detachers) detach();
		};
	};
}
