---
title: "AKS startup error: Token refresh failed with invalid client secret error"
tags: [azure, kubernetes, troubleshooting]
---

I use Azure Kubernetes Service (AKS) clusters for demo purposes.
I stop and start them when needed but I had the surprise today to see my clusters in error while starting up.

<!-- more -->

![AKS cluster in error in Azure Portal](../images/aks-secret-cluster-error.png)

![Details of the AKS startup error](../images/aks-secret-error-details.png)

From my terminal, once connected with `az login` I tried to run `az update --ids` but it showed the same error.

![Same error from Azure CLI](../images/aks-secret-cli-error.png)

Then I remembered I updated recently the secret of the Azure AD application used to create this cluster, as the previous secret has expired in July so I executed the `az aks update-credentials` and it worked.
My clusters are back online!

![AKS cluster running again in Azure Portal](../images/aks-secret-cluster-running.png)

Tip #1: look for entries in the Activity log of Azure Monitor while troubleshooting an issue on Azure.
You'll know for sure what happened and get the details.

![Activity log in Azure Monitor](../images/aks-secret-activity-log.png)

Tip #2: review the Automation / Export template of the resource for all information.
Azure Portal is a Web UI that does not display all fields.
In this particular case, the only way to review the service principal field was to look at the template json content.

![Export template page of the AKS resource](../images/aks-secret-export-template.png)

References:

- [Update AKS cluster with service principal credentials](https://learn.microsoft.com/en-us/azure/aks/update-credentials#update-aks-cluster-with-service-principal-credentials)
