# BC Custom API Metadata Summary

Generated at: 2026-09-16T09:07:11Z

Supplemental audits:

- 2026-09-16T08:44:03Z added `actJGPProdOrderEntries` from live BC Trail metadata.
- 2026-09-16T09:07:11Z rechecked all custom API entity sets, entity types, keys, fields, nullable flags, max lengths, and enum types. No schema drift was found versus `bc-metadata-entities.json`.

Source: live Business Central custom API `$metadata` (`api/appCentric/actJGP/v2.0`).

## Entity Sets

| Entity Set | Entity Type |
|---|---|
| entityDefinitions | Microsoft.NAV.entityMetadata |
| companies | Microsoft.NAV.company |
| subscriptions | Microsoft.NAV.subscriptions |
| externaleventsubscriptions | Microsoft.NAV.externaleventsubscriptions |
| externalbusinesseventdefinitions | Microsoft.NAV.externalbusinesseventdefinitions |
| apicategoryroutes | Microsoft.NAV.apicategoryroutes |
| actJGPProductionEntries | Microsoft.NAV.actJGPProductionEntry |
| actJGPProdOrderEntries | Microsoft.NAV.actJGPProdOrderEntry |
| actJGPBSOs | Microsoft.NAV.actJGPBSO |
| actJGPBSOLines | Microsoft.NAV.actJGPBSOLine |
| actJGPReleasedProdOrders | Microsoft.NAV.actJGPReleasedProdOrder |
| actJGPReleasedProdOrderLines | Microsoft.NAV.actJGPReleasedProdOrderLine |
| actJGPSOEntries | Microsoft.NAV.actJGPSOEntry |
| actJGPCustomers | Microsoft.NAV.actJGPCustomer |
| actJGPItems | Microsoft.NAV.actJGPItem |
| actJGPItemUOMs | Microsoft.NAV.actJGPItemUOM |
| actJGPLocations | Microsoft.NAV.actJGPLocation |
| actJGPResources | Microsoft.NAV.actJGPResource |

## Custom API Actions

_No actions/functions were exposed in the custom API metadata document._

## ODataV4 Actions

These actions are exposed by the BC ODataV4 metadata, not the custom API metadata.

| Action | Return Type |
|---|---|
| JGPIntegrationMgt_CreateSOFromStaging | Edm.String |
| JGPIntegrationMgt_PostProductionEntry | Edm.String |
| JGPIntegrationMgt_TestFunction | Edm.Int32 |
| JGPIntegrationMgt_fnCreateReleasedProdOrderFromStaging | Edm.String |
| JGPIntegrationMgt_fnGetBSOLineLineAvailability | Edm.Decimal |

## Entity Types

### entityMetadata

Keys: entityName

| Field | Type | Nullable | MaxLength |
|---|---|---:|---:|
| entityName | Edm.String | false |  |
| entitySetName | Edm.String | true |  |
| entityCaptions | Collection(Microsoft.NAV.entityMetadataLabel) | true |  |
| entitySetCaptions | Collection(Microsoft.NAV.entityMetadataLabel) | true |  |
| properties | Collection(Microsoft.NAV.entityMetadataField) | true |  |
| actions | Collection(Microsoft.NAV.entityMetadataAction) | true |  |
| enumMembers | Collection(Microsoft.NAV.entityMetadataEnumMember) | true |  |

### company

Keys: id

| Field | Type | Nullable | MaxLength |
|---|---|---:|---:|
| id | Edm.Guid | false |  |
| systemVersion | Edm.String | true |  |
| timestamp | Edm.Int64 | true |  |
| name | Edm.String | true | 30 |
| displayName | Edm.String | true | 250 |
| businessProfileId | Edm.String | true | 250 |
| systemCreatedAt | Edm.DateTimeOffset | true |  |
| systemCreatedBy | Edm.Guid | true |  |
| systemModifiedAt | Edm.DateTimeOffset | true |  |
| systemModifiedBy | Edm.Guid | true |  |

Navigation:
- actJGPProductionEntries: Collection(Microsoft.NAV.actJGPProductionEntry)
- actJGPProdOrderEntries: Collection(Microsoft.NAV.actJGPProdOrderEntry)
- actJGPBSOs: Collection(Microsoft.NAV.actJGPBSO)
- actJGPBSOLines: Collection(Microsoft.NAV.actJGPBSOLine)
- actJGPReleasedProdOrders: Collection(Microsoft.NAV.actJGPReleasedProdOrder)
- actJGPReleasedProdOrderLines: Collection(Microsoft.NAV.actJGPReleasedProdOrderLine)
- actJGPSOEntries: Collection(Microsoft.NAV.actJGPSOEntry)
- actJGPCustomers: Collection(Microsoft.NAV.actJGPCustomer)
- actJGPItems: Collection(Microsoft.NAV.actJGPItem)
- actJGPItemUOMs: Collection(Microsoft.NAV.actJGPItemUOM)
- actJGPLocations: Collection(Microsoft.NAV.actJGPLocation)
- actJGPResources: Collection(Microsoft.NAV.actJGPResource)

### subscriptions

Keys: subscriptionId

| Field | Type | Nullable | MaxLength |
|---|---|---:|---:|
| subscriptionId | Edm.String | false | 150 |
| notificationUrl | Edm.String | false |  |
| resource | Edm.String | false |  |
| timestamp | Edm.Int64 | true |  |
| userId | Edm.Guid | true |  |
| lastModifiedDateTime | Edm.DateTimeOffset | true |  |
| clientState | Edm.String | true | 2048 |
| expirationDateTime | Edm.DateTimeOffset | true |  |
| systemCreatedAt | Edm.DateTimeOffset | true |  |
| systemCreatedBy | Edm.Guid | true |  |
| systemModifiedAt | Edm.DateTimeOffset | true |  |
| systemModifiedBy | Edm.Guid | true |  |

### externaleventsubscriptions

Keys: id

| Field | Type | Nullable | MaxLength |
|---|---|---:|---:|
| id | Edm.Guid | false |  |
| companyId | Edm.Guid | true |  |
| timestamp | Edm.Int64 | true |  |
| appId | Edm.Guid | true |  |
| eventName | Edm.String | true | 80 |
| companyName | Edm.String | true | 30 |
| userId | Edm.Guid | true |  |
| notificationUrl | Edm.String | true | 2048 |
| lastModifiedDateTime | Edm.DateTimeOffset | true |  |
| clientState | Edm.String | true | 2048 |
| subscriptionType | Edm.String | true |  |
| eventVersion | Edm.String | true | 43 |
| subscriptionState | Edm.String | true |  |
| systemCreatedAt | Edm.DateTimeOffset | true |  |
| systemCreatedBy | Edm.Guid | true |  |
| systemModifiedAt | Edm.DateTimeOffset | true |  |
| systemModifiedBy | Edm.Guid | true |  |

### externalbusinesseventdefinitions

Keys: appId, name, eventVersion

| Field | Type | Nullable | MaxLength |
|---|---|---:|---:|
| appId | Edm.Guid | false |  |
| name | Edm.String | false | 80 |
| eventVersion | Edm.String | false | 43 |
| isObsolete | Edm.Boolean | true |  |
| obsoleteReason | Edm.String | true | 250 |
| obsoleteTag | Edm.String | true | 43 |
| payload | Edm.String | false |  |
| displayName | Edm.String | true | 250 |
| description | Edm.String | true | 1024 |
| category | Edm.String | true | 250 |
| appName | Edm.String | true | 250 |
| appPublisher | Edm.String | true | 250 |
| appVersion | Edm.String | true | 43 |

### apicategoryroutes

Keys: route

| Field | Type | Nullable | MaxLength |
|---|---|---:|---:|
| route | Edm.String | false |  |
| publisher | Edm.String | true | 40 |
| group | Edm.String | true | 40 |
| version | Edm.String | true | 10 |

### actJGPProductionEntry

Keys: id

| Field | Type | Nullable | MaxLength |
|---|---|---:|---:|
| id | Edm.Guid | false |  |
| entryNo | Edm.Int32 | true |  |
| postingDate | Edm.Date | true |  |
| orderNo | Edm.String | true | 20 |
| orderLineNo | Edm.Int32 | true |  |
| documentNo | Edm.String | true | 20 |
| itemNo | Edm.String | true | 20 |
| description | Edm.String | true | 100 |
| description2 | Edm.String | true | 50 |
| operationNo | Edm.String | true | 10 |
| runTime | Edm.Decimal | true |  |
| setupTime | Edm.Decimal | true |  |
| outputQuantity | Edm.Decimal | true |  |
| scrapQuantity | Edm.Decimal | true |  |
| unitOfMeasureCode | Edm.String | true | 10 |
| outputQuantity2nd | Edm.Decimal | true |  |
| uom2nd | Edm.String | true | 10 |
| actualResourceCode | Edm.String | true | 20 |
| Posted | Edm.Boolean | true |  |

Navigation:
- actJGPReleasedProdOrder: Microsoft.NAV.actJGPReleasedProdOrder

### actJGPProdOrderEntry

Keys: id

| Field | Type | Nullable | MaxLength |
|---|---|---:|---:|
| id | Edm.Guid | false |  |
| entryNo | Edm.Int32 | true |  |
| sourceType | Microsoft.NAV.prodOrderSourceType | true |  |
| sourceNo | Edm.String | true | 20 |
| quantity | Edm.Decimal | true |  |
| unitOfMeasureCode | Edm.String | true | 10 |
| dueDate | Edm.Date | true |  |
| locationCode | Edm.String | true | 10 |
| created | Edm.Boolean | true |  |
| createdDocumentNo | Edm.String | true | 20 |
| errorMessage | Edm.String | true | 250 |

### actJGPBSO

Keys: id

| Field | Type | Nullable | MaxLength |
|---|---|---:|---:|
| id | Edm.Guid | false |  |
| no | Edm.String | true | 20 |
| sellToCustomerNo | Edm.String | true | 20 |
| billToCustomerNo | Edm.String | false | 20 |
| currencyCode | Edm.String | true | 10 |
| status | Microsoft.NAV.salesDocumentStatus | true |  |
| projectName | Edm.String | true | 50 |
| shipToAddress | Edm.String | true | 100 |
| shipToAddress2 | Edm.String | true | 50 |
| shipToContact | Edm.String | true | 100 |
| shipToPostCode | Edm.String | true | 20 |
| projectcode | Edm.String | true | 20 |
| bsoStatus | Edm.String | true |  |

Navigation:
- actJGPBSOLines: Collection(Microsoft.NAV.actJGPBSOLine)

### actJGPBSOLine

Keys: id

| Field | Type | Nullable | MaxLength |
|---|---|---:|---:|
| id | Edm.Guid | false |  |
| lineNo | Edm.Int32 | true |  |
| documentNo | Edm.String | true | 20 |
| no | Edm.String | true | 20 |
| description | Edm.String | true | 100 |
| description2 | Edm.String | true | 50 |
| quantity | Edm.Decimal | true |  |
| uom | Edm.String | true | 10 |
| locationCode | Edm.String | true | 10 |
| thickness | Edm.Decimal | true |  |
| hollow | Edm.Decimal | true |  |
| diameter | Edm.Decimal | true |  |
| width | Edm.Decimal | true |  |
| length | Edm.Decimal | true |  |
| wiredNonWired | Edm.String | true |  |
| panel | Edm.String | true | 20 |
| uom2nd | Edm.String | true | 10 |
| unitPrice | Edm.Decimal | true |  |
| outstandingQuantity | Edm.Decimal | true |  |
| discountAmount | Edm.Decimal | true |  |
| lineAmount | Edm.Decimal | true |  |

Navigation:
- actJGPBSO: Microsoft.NAV.actJGPBSO

### actJGPReleasedProdOrder

Keys: id

| Field | Type | Nullable | MaxLength |
|---|---|---:|---:|
| id | Edm.Guid | false |  |
| no | Edm.String | true | 20 |
| description | Edm.String | true | 100 |
| description2 | Edm.String | true | 50 |
| sourceType | Microsoft.NAV.prodOrderSourceType | true |  |
| sourceNo | Edm.String | true | 20 |
| quantity | Edm.Decimal | true |  |
| dueDate | Edm.Date | true |  |
| startingDate | Edm.Date | true |  |
| startingTime | Edm.String | true |  |
| endingDate | Edm.Date | true |  |
| endingTime | Edm.String | true |  |
| locationCode | Edm.String | true | 10 |
| thickness | Edm.Decimal | true |  |
| hollow_ProdOrder | Edm.Decimal | true |  |
| diameter_ProdOrder | Edm.Decimal | true |  |
| resourceCode | Edm.String | true | 20 |

Navigation:
- actJGPReleasedProdOrderLines: Collection(Microsoft.NAV.actJGPReleasedProdOrderLine)

### actJGPReleasedProdOrderLine

Keys: id

| Field | Type | Nullable | MaxLength |
|---|---|---:|---:|
| id | Edm.Guid | false |  |
| lineNo | Edm.Int32 | true |  |
| itemNo | Edm.String | true | 20 |
| description | Edm.String | true | 100 |
| description2 | Edm.String | true | 50 |
| quantity | Edm.Decimal | true |  |
| uom | Edm.String | true | 10 |
| quanitty2nd | Edm.Decimal | true |  |
| uom2nd | Edm.String | true | 10 |
| width | Edm.Decimal | true |  |
| length | Edm.Decimal | true |  |
| wiredNonWired | Edm.String | true |  |
| kgPerM2 | Edm.Decimal | true |  |
| panel | Edm.String | true | 20 |
| thickness | Edm.Decimal | true |  |
| hollow | Edm.Decimal | true |  |
| diameter | Edm.Decimal | true |  |
| finishedQuantity | Edm.Decimal | true |  |
| remainingQuantity | Edm.Decimal | true |  |

### actJGPSOEntry

Keys: id

| Field | Type | Nullable | MaxLength |
|---|---|---:|---:|
| id | Edm.Guid | false |  |
| entryNo | Edm.Int32 | true |  |
| blanketOrderNo | Edm.String | true | 20 |
| blanketOrderLineNo | Edm.Int32 | true |  |
| postingDate | Edm.Date | true |  |
| orderDate | Edm.Date | true |  |
| documentDate | Edm.Date | true |  |
| dueDate | Edm.Date | true |  |
| externalDocumentNo | Edm.String | true | 35 |
| customerPoNo | Edm.String | true | 35 |
| currencyCode | Edm.String | true | 10 |
| paymentMethodCode | Edm.String | true | 10 |
| quantity | Edm.Decimal | true |  |
| uomCode | Edm.String | true | 10 |
| quantity2nd | Edm.Decimal | true |  |
| uom2ndCode | Edm.String | true | 10 |
| unitPrice | Edm.Decimal | true |  |
| lineAmountDisc | Edm.Decimal | true |  |
| created | Edm.Boolean | true |  |
| createdDocumentNo | Edm.String | true | 20 |

Navigation:
- actJGPBSO: Microsoft.NAV.actJGPBSO

### actJGPCustomer

Keys: no

| Field | Type | Nullable | MaxLength |
|---|---|---:|---:|
| id | Edm.Guid | true |  |
| no | Edm.String | false | 20 |
| name | Edm.String | true | 100 |
| salespersonCode | Edm.String | true | 20 |
| address | Edm.String | true | 100 |
| address2 | Edm.String | true | 50 |
| countryRegionCode | Edm.String | true | 10 |
| city | Edm.String | true | 30 |
| county | Edm.String | true | 30 |
| postCode | Edm.String | true | 20 |
| phoneNo | Edm.String | true | 30 |
| email | Edm.String | true | 80 |
| businessRegistrationNumber | Edm.String | true | 50 |
| taxIdentificationNumber | Edm.String | true | 30 |
| currencyCode | Edm.String | true | 10 |
| paymentTermsCode | Edm.String | true | 10 |
| gstUEN | Edm.String | true | 20 |

### actJGPItem

Keys: no

| Field | Type | Nullable | MaxLength |
|---|---|---:|---:|
| id | Edm.Guid | true |  |
| no | Edm.String | false | 20 |
| description | Edm.String | true | 100 |
| description2 | Edm.String | true | 50 |
| baseUOM | Edm.String | true | 10 |
| unitPrice | Edm.Decimal | true |  |
| thickness | Edm.Decimal | true |  |
| hollow | Edm.Decimal | true |  |
| diameter | Edm.Decimal | true |  |
| width | Edm.Decimal | true |  |
| length | Edm.Decimal | true |  |
| wiredNonWired | Edm.String | true | 4 |
| kgPerM2 | Edm.Decimal | true |  |
| panel | Edm.String | true | 20 |
| remarks | Edm.String | true | 50 |
| productionBOMNo | Edm.String | true | 20 |
| routingNo | Edm.String | true | 20 |
| uom2nd | Edm.String | true | 10 |

### actJGPItemUOM

Keys: itemNo, code

| Field | Type | Nullable | MaxLength |
|---|---|---:|---:|
| id | Edm.Guid | true |  |
| itemNo | Edm.String | false | 20 |
| code | Edm.String | false | 10 |
| qtyPerUOM | Edm.Decimal | true |  |
| uoM2nd | Edm.Boolean | true |  |
| cubage | Edm.Decimal | true |  |
| weight | Edm.Decimal | true |  |
| thickness | Edm.Decimal | true |  |
| width | Edm.Decimal | true |  |
| length | Edm.Decimal | true |  |

### actJGPLocation

Keys: code

| Field | Type | Nullable | MaxLength |
|---|---|---:|---:|
| id | Edm.Guid | true |  |
| code | Edm.String | false | 10 |
| name | Edm.String | true | 100 |

### actJGPResource

Keys: no

| Field | Type | Nullable | MaxLength |
|---|---|---:|---:|
| id | Edm.Guid | true |  |
| no | Edm.String | false | 20 |
| name | Edm.String | true | 100 |
| name2 | Edm.String | true | 50 |
