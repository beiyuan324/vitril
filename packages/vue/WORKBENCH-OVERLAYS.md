# Workbench confirmations and hints

`GlassConfirmDialog` is for a consequential action, not a general content dialog.
The least-destructive button receives focus first. Outside clicks do not close it;
while the action is pending, cancellation and Escape are also blocked. A successful
`confirm-action` closes the dialog. Returning `false` leaves it open. Rejection
shows the localized `error-label` and emits `confirm-error` without closing, so the
user can retry. A callback must handle its own business action and cancellation;
externally setting `v-model:open` to false does not abort that action.

```vue
<GlassConfirmDialog
  trigger="Remove"
  title="Remove this entry?"
  description="Only this entry will be removed."
  confirm-label="Remove entry"
  cancel-label="Keep entry"
  pending-label="Removing"
  error-label="Could not remove the entry. Try again."
  variant="danger"
  :confirm-action="removeEntry"
/>

<GlassTooltip text="Download a CSV of the current results">
  <GlassButton icon-only variant="ghost" @click="downloadReport">
    <template #icon><DownloadIcon /></template>
    Download report
  </GlassButton>
</GlassTooltip>
```

`GlassTooltip` takes a single already-named, focusable trigger. It is supplemental
plain text, not the trigger's name or a container for actions. Mouse hover and
keyboard focus reveal it; taps activate the original trigger normally, without a
second tap. Keep descriptions needed by touch users visible in the interface.
