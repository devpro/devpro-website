---
title: "Create an Angular 7 / ASP.NET Core 2.2 application and push it to Azure"
tags: [how-to, dotnet, angular, azure, azure-devops]
---

I recently initiated a new Web Application with **Angular** for the front-end side (JavaScript) and **ASP.NET Core** for web application hosting and back-end side.

<!-- more -->

Implementing the full CI/CD cycle was not easy, some digging and experimentation was necessary to make everything work.
The goal of this article is to provide an easy (I hope!) procedure to see the different steps and tricks.

The biggest advantage of this technical solution (in comparison to a pure Angular app) is that I can hide and protect calls to particular APIs, either restricted in the IS (internal network) or critical such as the authentication.

Source code is available on GitHub: [devpro/aspnetcore-angular-sample](https://github.com/devpro/aspnetcore-angular-sample).

## 1. Setup

- **.NET Core 2.2 SDK**
  - At the time of writing (3rd of Feb '19), 2.2 is not installed with the latest version of Visual Studio 2017 (15.9.6), you have to install it manually from [dotnet/download](https://dotnet.microsoft.com/download).
    Latest version is Microsoft .NET Core SDK 2.2.103 which installs: .NET Core SDK 2.2.103, .NET Core Runtime 2.2.1 and ASP.NET Core Runtime 2.2.1.
  - You can check the version by running: **dotnet -v**.
- **NPM**
  - NPM comes with the installation of [NodeJS](https://nodejs.org/en/)
  - You can upgrade the version by running: **npm install -g npm** (self update is one of my favorite console features) and check the version: **npm -v** (6.7.0 at the time).
- [Visual Studio 2017](https://visualstudio.microsoft.com/vs/whatsnew) (optional)
  - Version 15.9.6
  - Workloads: "ASP.NET and web development", ".NET Core cross-platform development"
- [GitHub](https://github.com/) account or any other **git** remote repository provider account
- **[Azure](https://portal.azure.com)** account
- **[Azure DevOps](https://dev.azure.com)** (formerly named VSTS)
- [**SonarCloud**](https://sonarcloud.io/) account (optional), it is free and you can log in with your GitHub account

## 2. Create the web application

### 2.1 Initiate a Git repository (source control)

You can chose the provider you want as long as it is accessible from Azure DevOps.
Personnally, I would go with GitHub.

![Creation of the Git repository](../images/angular-aspnetcore-git-repository.png)

Then, you just have to clone this repository locally and create a new feature branch.
It is optional to do this before the following but it is how I'm used to work 😀.

### 2.2 Use Visual Studio template

Open "Visual Studio 2017" and click on "Create new project...".
A small wizard will help you create the first project.
You could do this also from the command line with dotnet.

Go in ".NET Core" and select "ASP.NET Core Web Application", edit the name, location (where you did the git clone) and solution name.
Click "OK" to go on the second page, make sure you can see "ASP.NET Core 2.2" at the top of the window, select "Angular" and click on "OK".

![New Project window in Visual Studio](../images/angular-aspnetcore-vs-new-project.png)

![New ASP.NET Core Web Application window in Visual Studio](../images/angular-aspnetcore-vs-template.png)

At this point, the project has been created, you can see the file hierarchy in the "Solution Explorer" Window.
There are not much but this is why .NET Core is so great (in comparison with the old .NET way), very few files are needed so much easier to work with!

Feel free to have a look at the different files:

- **ClientApp** is where the Angular application is located
- **Controllers** is where you have ASP.NET Controllers, there is a basic Controller here to demonstrate the call from Angular application
- Pages directory and Program.cs file can be ignored, it's the plumbing between ASP.NET Core and Angular
- **Startup.cs** is important for the configuration of the ASP.NET application (like dependency injection configuration)

### 2.3 File edition

Some updates need to be made on the source code that has been generated to make everything work.

- **src** directory
  - Manually rename the solution folder created by VS 2017 to **src**, edit and move the **.sln** (solution) file so that it is at the root folder.
  - Add a **.gitattributes** file and a **.gitignore** file at the root to avoid git issues.
  - NB: I don't like the "autocrlf" option and I prefer to do it per repository.
    Fighting with line ending is a great battle for Windows developers, a cousin of the "Fun with Encoding" subject...

- **src/WebApp/.gitignore**
  - Add the following lines

```bash
# Local development settings
/appsettings.Development.json
```

- **\*.csproj** files
  - As we're going to use SonarCloud, mandatory lines must be added to every csproj file of the solution (look at AssemblyName, RootNameSpace, ProjectGuid and the Debug PropertyGroup).

```xml
  <PropertyGroup>
    <TargetFramework>netcoreapp2.2</TargetFramework>
    <AssemblyName>Devpro.AspNetCoreAngularSample.WebApp</AssemblyName>
    <RootNamespace>Devpro.AspNetCoreAngularSample.WebApp</RootNamespace>
    <ProjectGuid>{01549AAD-2FF4-4B8B-9B63-7E00C2948E96}</ProjectGuid>
    <TypeScriptCompileBlocked>true</TypeScriptCompileBlocked>
    <TypeScriptToolsVersion>Latest</TypeScriptToolsVersion>
    <IsPackable>false</IsPackable>
    <SpaRoot>ClientApp\</SpaRoot>
    <DefaultItemExcludes>$(DefaultItemExcludes);$(SpaRoot)node_modules\**</DefaultItemExcludes>

    <!-- Set this to true if you enable server-side prerendering -->
    <BuildServerSideRenderer>false</BuildServerSideRenderer>
  </PropertyGroup>

  <PropertyGroup Condition="'$(Configuration)|$(Platform)'=='Debug|AnyCPU'">
    <DebugType>full</DebugType>
    <DebugSymbols>true</DebugSymbols>
  </PropertyGroup>
```

### 2.4 Build

You can build either from Visual Studio or from the command line by running: **dotnet build**.

It will take several minutes to do the first build as npm will gather the packages from scratch but it will be almost immediate afterwards.

![Build of the application](../images/angular-aspnetcore-build.png)

### 2.5 Run

You can run the web application directly from Visual Studio (with Debug) or easily from the command line by running: **dotnet run --project src/WebApp**.

The site will be available on [localhost:5000](https://localhost:5001/).
You may have a security alert about certificate and HTTPS, you can deactivate this from Startup.cs if it annoys you.

You can then enjoy very basic Angular POC functionalities by going on the "Counter" and "Fetch data" pages.

![Application running locally](../images/angular-aspnetcore-run.png)

### 2.6 Test

An important part of the CI pipeline is to run the tests and produce the code coverage.

- To do so, you have to install the following NPM packages: **npm install karma-junit-reporter karma-phantomjs-launcher phantomjs-prebuilt --save-dev**
- And, manually edit:
  - **package.json** to add test-ci target
  - **angular.json** to add codeCoverageExclude for test
  - **src/karma.conf.js** to add phantomjs and junit configuration
  - **src/polyfills.ts** to uncomment es6 lines
- Then, you can launch the tests locally with: **npm test**, **npm run test-ci**

## 3. Create the Continuous Integration (CI) pipeline

### 3.1 Create a new SonarCloud project

Go to [SonarCloud](https://sonarcloud.io/projects), click on your Organization, then click on "Administration" and "Projects Management".

![Projects Management page in SonarCloud](../images/angular-aspnetcore-sonarcloud-projects.png)

Click on "Create Project" and fill the name and the key.
You can then create a token if not done already, this is required from Azure DevOps to create a connection between the two systems.

### 3.2 Create a new Build Pipeline

*You can find the full definition from the public project* [*Demo*](https://dev.azure.com/devprofr/demo/_build?definitionId=9) *(you can export the json definition of the pipeline).*

Go to "Azure DevOps", log in, create a new Project (or use an existing one).
Then, click "Pipelines" > "Builds" from the menu on the left and click on "New Pipeline".

![New pipeline page in Azure DevOps](../images/angular-aspnetcore-new-pipeline.png)

There are basically two ways to do it: 1/ yaml file, 2/ visual designer (this is for me the easiest way to learn).
Click on the link "Use the visual designer", select the "source" (git repository), gives an authorization if it's the first time it's done.
Finally, select "ASP.NET Core" template and click on Apply.
The UI configuration will be displayed and you can do everything from here.

![CI pipeline in Azure DevOps](../images/angular-aspnetcore-ci-pipeline.png)

```txt
Tasks
  Pipeline
    Agent Pool=Hosted VS2017
Variables
  PHANTOMJS_BIN=$(System.DefaultWorkingDirectory)\src\WebApp\ClientApp\node_modules.bin\phantomjs.cmd
```

You can see an example of a project in SonarCloud: [https://sonarcloud.io/dashboard?id=devpro.demo.angular-aspnetcore](https://sonarcloud.io/dashboard?id=devpro.demo.angular-aspnetcore).

## 4. Create the Continuous Deployment (CD) pipeline

### 4.1 Create a packaging pipeline (PKG)

CI pipeline is used to continuously check the quality of the code source, it needs to run in Debug mode and be as quick as possible.
On the other hand, we need a pipeline to generate an optimized version of the website, only when needed.
This is where the packaging pipeline finds its use! (see the [working example of the packaging pipeline](https://dev.azure.com/devprofr/demo/_build?definitionId=10&_a=summary)) You can configure the triggers to match your delivery process.

![Packaging pipeline in Azure DevOps](../images/angular-aspnetcore-pkg-pipeline.png)

### 4.2 Create a Azure Web App resource

Creating a new Azure resource is easy to do manually with the portal, but you can also automate it.

![Choice of the pricing tier in Azure Portal](../images/angular-aspnetcore-azure-pricing-tier.png)

![New App Service plan in Azure Portal](../images/angular-aspnetcore-azure-service-plan.png)

![Web App creation in Azure Portal](../images/angular-aspnetcore-azure-web-app.png)

![Overview of the Web App in Azure Portal](../images/angular-aspnetcore-azure-overview.png)

### 4.2 Create a Release Pipeline (CD)

In "Azure DevOps", go to "Pipelines" > "Releases" and create a new pipeline.
The "Azure App Service deployment" is easy to configure and will get you started quickly. (see the [working example of the release pipeline](https://dev.azure.com/devprofr/demo/_release?definitionId=1))

![Release pipeline in Azure DevOps](../images/angular-aspnetcore-cd-pipeline.png)

Final step is to create a package it and release it, wait for the deployment and "Voilà"!

This is it!
If you are working on this stack and have some issues, I hope it will help you find quickly how to fix them.
Don't hesitate to contact me or to leave a comment on this post.
Happy coding 😉
