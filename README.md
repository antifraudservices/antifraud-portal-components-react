# Antifraud Portal Components React

Product-neutral React components for identity review, wallet presentation,
professional activation and provider-issued credential journeys. Applications
supply controlled state, localized content and trusted backend adapters.

## Choose a component

| Use case | Components |
| --- | --- |
| Identity and relationships | `IdentityEntityEditorV2`, `IdentityEvidenceWorkspace`, `IdentityEvidenceEditor` |
| Subject access requests | `SubjectAccessRequestPanel` |
| Professional activation | `ProfessionalProfileActivationPanel`, `ExistingProfessionalProfilePanel` |
| Qualifications | `QualificationEvidenceEditor`, `ProfessionalQualificationCard` |
| Device assistance | `DeviceAssistancePreferences` |
| Communications | `AccountCommunications`, `CommunicationThreads`, `AntifraudConversationSurface` |

The package also provides wallet QR/deep-link presentation, verifier and
issuance status, attestation review, workforce assignment controls,
notification previews, a shared shell, Personal Trust workspace, Professional
operations home, and neutral Places/Services/Products catalog presentation.
Import components from their named subpaths or the package root.

## Connect the host application

Components render state and emit typed intentions. The application resolves
eligible actions and handles authentication, provider calls, uploads,
persistence, verification and signatures in its trusted backend.

Follow [identity and workforce integration](docs/PORTAL_OWNERSHIP.md) for the
activation, access, qualification and provider workflows. It describes the
server checks and the distinction between presentation and credential issuance.

Import `styles.css` once, or use the relevant independent stylesheet such as
`identity-entry.css` or `professional-profile.css`. The shared shell accepts a
header slot for the common `PortalHeader`, keeping typography, theme and text
size consistent across applications. React and React DOM are peer dependencies.

## Integrate the support workspace

Import `SupportWorkspace` from `antifraud-portal-components-react/support-workspace` and load `antifraud-portal-components-react/support-workspace.css` when the host does not already load the package styles. Add the localized navigation link in the host header or workspace.

Pass the signed-in reporter's tickets and the service and organization options authorized by the host. A catalog link can provide `initialServiceId` to preselect a service from those options. `organizationView` enables organization browsing and takes a separately authorized result. `sharedView` accepts published incident summaries and customer-visible updates. Supply its `onFollow` action only when the host supports subscriptions and notifications. The host refreshes the view after confirmation. Organization and shared views are read-only.

The host owns authentication, authorization, support-system transport and readback. Recheck membership and roles for each list, detail, attachment and write. Keep private conversations, private notes and attachments out of data passed to peers. For creation, use the supplied `requestId` to recover the same ticket on a retry of the same submission. Return a ticket number only after creation is confirmed; refresh the personal list after creation and replies.

## Integrate communications

Import `CommunicationThreads` from
`antifraud-portal-components-react/communication-threads` and load
`antifraud-portal-components-react/communication-threads.css` for its styles. The host supplies the visible
thread identifiers and localized names, an optional description for each
thread, and the current selection. `onSelect` receives the selected identifier
or `undefined` for the combined view. The host resolves thread membership,
loads the transcript, and manages read state and delivery.

## Integrate device assistance

Use controlled feature state to show availability, opt-in and an explicit
preparation action. The [device assistance guide](docs/DEVICE_ASSISTANCE.md)
covers model downloads, worker cancellation, pending results and permissions.
Use the independent component/CSS subpaths on account pages to avoid loading
unrelated conversation modules.

## Planned attachment panel

The [attachment-panel use case](docs/ATTACHMENT_PANEL_USE_CASE.md) describes the
planned Schema.org metadata renderer and protected DIDComm transport boundary.

## Validate the application

Components must be accessible and keyboard-operable. Shared tests cover their
interaction states; consuming applications test their actual backend and
provider journeys before deployment. Native wrappers require their own
executable checks. See the integration guide for validation responsibilities.

## License

Apache-2.0.

### Public offering discovery

`PublicOfferingDirectory`, from `antifraud-portal-components-react/public-offering-directory`,
renders a controlled public catalogue. Supply entries, sector/category and ISO
geography options, `query`, `view`, translated `copy`, `onQueryChange` and
`onViewChange`. One product has multiple territorial offers. Selecting a country
clears the subdivision; both geographic filters are optional. Search matches a
product, publisher or relevant seller. Delivery, operation and support remain
separate assertions. The component makes no network, persistence or authority
decision. Import the package stylesheet for framework-independent layout.

### Credential QR capture

`CredentialQrCapture` is a controlled, container-neutral candidate input. Import it from `antifraud-portal-components-react/credential-qr-capture` or the package root. Pass `value`, `onChange`, `onVerify`, and all labels through `copy`; the host owns verification, pending state and results. Paste accepts the complete numeric `shc:/` value without trimming or truncation. Camera/image capture updates the candidate only; the Verify button explicitly calls the host. It grants no identity or signature status.

PNG/JPEG and inert SVG QR images are bounded to 4 MiB and 16 million decoded pixels. SVG permits plain geometry and rejects active content, external references, entities and embedded documents. Camera tracks stop on Close or unmount, including a late permission grant. The same internal camera/jsQR primitives serve existing professional-profile capture. No network, persistence or credential-verification operation belongs to this component.

### Organization service activation

Import `ServiceActivation` and `ServicePaymentOptions` from
`antifraud-portal-components-react/service-activation`. Import
`antifraud-portal-components-react/service-activation.css` for the shared layout.

The host supplies the available services, versioned terms and any purchase
options. Its backend scopes them to the authorized organization and returns
the current quote when `onQuote` receives a quantity or payment-method change.
`onConfirm` submits the selected service identifiers, accepted terms versions
and, for paid services, matching quote identifiers. The host validates these
against its own configuration and keeps checkout and invoice links, dates
and activation outcomes current. The host handles retries using the original
activation identifier.

## Accessibility

Screens and collapsible sections use a required localized title, with an
optional localized subtitle and description. The host supplies copy for the
active locale. The [shared accessibility contract](https://github.com/antifraudservices/antifraud-common-components-react/blob/30b8843e3c652f68b2709a0cea01c64a70aab8aa/docs/COMPONENT_INTEGRATION.md#shared-screen-and-disclosure-accessibility)
covers heading hierarchy, accessible names, keyboard interaction and
expanded-state semantics. This is an adoption requirement for a future
shared component version.
