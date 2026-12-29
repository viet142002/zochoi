export type Messages<T> = { [K in keyof T]: T[K] extends string ? string : T[K] };
