param location string
param tags object
param webName string
param managedEnvironmentId string
param registryName string
param acrPullRoleId string
param placeholderImage string
param bootstrap bool

// Container Apps checks registry access even for public images. Create the principal
// without a registry, credentials or public ingress before binding AcrPull.
resource bootstrapWeb 'Microsoft.App/containerApps@2024-03-01' = if (bootstrap) {
  name: webName
  location: location
  tags: union(tags, { 'azd-service-name': 'web' })
  identity: { type: 'SystemAssigned' }
  properties: {
    managedEnvironmentId: managedEnvironmentId
    configuration: { activeRevisionsMode: 'Single' }
    template: {
      containers: [
        {
          name: 'web'
          image: placeholderImage
          resources: { cpu: json('2.0'), memory: '4Gi' }
        }
      ]
      scale: { minReplicas: 0, maxReplicas: 1 }
    }
  }
}

resource web 'Microsoft.App/containerApps@2024-03-01' existing = { name: webName }
resource registry 'Microsoft.ContainerRegistry/registries@2023-07-01' existing = { name: registryName }
resource pull 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  scope: registry
  name: guid(registry.id, web.id, acrPullRoleId)
  properties: {
    principalId: web.identity.principalId
    principalType: 'ServicePrincipal'
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', acrPullRoleId)
  }
  dependsOn: [bootstrapWeb]
}
