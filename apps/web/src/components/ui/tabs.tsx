/**
 * Tabs, from shadcn/ui. Radix brings the behavior that is easy to get wrong: arrow keys, one
 * stop for the Tab key and the link between each tab and its panel.
 */
import * as TabsPrimitive from '@radix-ui/react-tabs'
import type { ComponentProps } from 'react'

export const Tabs = TabsPrimitive.Root

export function TabsList(props: ComponentProps<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List
      className="flex flex-wrap gap-x-5 gap-y-1 border-b border-rule"
      {...props}
    />
  )
}

export function TabsTrigger(props: ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      className="-mb-px min-h-11 cursor-pointer border-b-3 border-transparent font-medium text-ink-soft hover:text-ink data-[state=active]:border-pine data-[state=active]:font-bold data-[state=active]:text-ink"
      {...props}
    />
  )
}

export function TabsContent(props: ComponentProps<typeof TabsPrimitive.Content>) {
  return <TabsPrimitive.Content className="@container pt-5" {...props} />
}
