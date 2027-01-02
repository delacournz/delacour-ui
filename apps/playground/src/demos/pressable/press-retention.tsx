import { Pressable, type PressableProps } from "@delacour/react-native-ui/pressable";
import { Text } from "@delacour/react-native-ui/text";
import { type ReactElement, useState } from "react";
import { View } from "react-native";
import type { DemoMeta } from "@/demos/types";

export const meta: DemoMeta = {
	title: "Press retention",
	caption:
		"Press a key and slide off it before lifting. The first drops the press, which is how you back out of a button. The second keeps it, and the third had already fired when your finger landed.",
};

type Key = Pick<PressableProps, "fireOn" | "pressRetention" | "pressRetentionDistance"> & { label: string };

const KEYS: readonly Key[] = [
	{ label: "Cancel", pressRetention: "cancel" },
	{ label: "Retain", pressRetention: "retain", pressRetentionDistance: 80 },
	{ fireOn: "pressIn", label: "Press in" },
];

function CountingKey({ label, ...press }: Key): ReactElement {
	const [count, setCount] = useState(0);
	return (
		<Pressable
			className="flex-1 items-center gap-1 rounded-xl bg-secondary py-4"
			haptic="selection"
			onPress={() => setCount((current) => current + 1)}
			testID={`retention-${label}`}
			{...press}
		>
			<Text className="font-medium text-base text-secondary-foreground">{label}</Text>
			<Text className="text-muted-foreground text-sm">{count}</Text>
		</Pressable>
	);
}

export function Demo(): ReactElement {
	return (
		<View className="flex-row gap-3">
			{KEYS.map((key) => (
				<CountingKey key={key.label} {...key} />
			))}
		</View>
	);
}
