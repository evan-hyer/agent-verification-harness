@IsTest
private class OpportunityKickoffTest {
    private static Opportunity deal(String stage) {
        return new Opportunity(
            Name = 'Synthetic kickoff fixture',
            StageName = stage,
            CloseDate = Date.today().addDays(14)
        );
    }

    // Use independent literals and inspect every task in the isolated fixture.
    private static void checkTask(Task actual, Id opportunityId, Id ownerId) {
        Assert.areEqual(opportunityId, actual.WhatId);
        Assert.areEqual(ownerId, actual.OwnerId);
        Assert.areEqual('Schedule customer kickoff', actual.Subject);
        Assert.areEqual(Date.today().addDays(1), actual.ActivityDate);
        Assert.areEqual('Not Started', actual.Status);
    }

    @IsTest
    static void assignsNewOwnerWhenOwnerAndStageChangeTogether() {
        User owner = new User(
            Username = 'kickoff.' + UserInfo.getOrganizationId() + '.' +
                Datetime.now().getTime() + '@example.invalid',
            Alias = 'kickoff', LastName = 'Fixture', Email = 'kickoff@example.invalid',
            ProfileId = UserInfo.getProfileId(), TimeZoneSidKey = 'America/New_York',
            LocaleSidKey = 'en_US', EmailEncodingKey = 'UTF-8', LanguageLocaleKey = 'en_US'
        );
        System.runAs(new User(Id = UserInfo.getUserId())) {
            insert owner;
        }
        Opportunity row = deal('Prospecting');
        insert row;
        row.OwnerId = owner.Id;
        row.StageName = 'Closed Won';

        Test.startTest();
        update row;
        Test.stopTest();

        List<Task> tasks = [SELECT WhatId, OwnerId, Subject, ActivityDate, Status FROM Task];
        Assert.areEqual(1, tasks.size());
        checkTask(tasks[0], row.Id, owner.Id);
    }

    @IsTest
    static void ignoresInsertAsWonAndNonQualifyingUpdates() {
        List<Opportunity> rows = new List<Opportunity>{
            deal('Closed Won'), deal('Prospecting'), deal('Prospecting'), deal('Closed Lost')
        };
        insert rows;
        Assert.areEqual(0, [SELECT count() FROM Task], 'Insert is never a transition');
        rows[0].Description = 'Still won';
        rows[1].StageName = 'Qualification';
        rows[2].StageName = 'Closed Lost';
        rows[3].StageName = 'Closed Won';

        Test.startTest();
        update rows;
        Test.stopTest();

        Assert.areEqual(0, [SELECT count() FROM Task]);
    }

    @IsTest
    static void keepsOriginalCompletedTaskOnEditAndRewin() {
        Opportunity row = deal('Prospecting');
        insert row;
        row.StageName = 'Closed Won';

        Test.startTest();
        update row;
        Task first = [SELECT Id FROM Task WHERE WhatId = :row.Id];
        first.Status = 'Completed';
        update first;
        row.Description = 'Edit while won';
        update row;
        Assert.areEqual(1, [SELECT count() FROM Task], 'Edit must not add a task');
        row.StageName = 'Prospecting';
        update row;
        Assert.areEqual(1, [SELECT count() FROM Task], 'Reopen must not add a task');
        row.StageName = 'Closed Won';
        update row;
        Test.stopTest();

        List<Task> tasks = [SELECT Id, Status, WhatId FROM Task];
        Assert.areEqual(1, tasks.size());
        Assert.areEqual(first.Id, tasks[0].Id, 'Do not replace the original task');
        Assert.areEqual(row.Id, tasks[0].WhatId);
        Assert.areEqual('Completed', tasks[0].Status);
    }

    @IsTest
    static void handlesTwoHundredWinsInOneBatch() {
        List<Opportunity> rows = new List<Opportunity>();
        for (Integer i = 0; i < 200; i++) {
            rows.add(deal('Prospecting'));
        }
        insert rows;
        Set<Id> pending = new Map<Id, Opportunity>(rows).keySet().clone();
        for (Opportunity row : rows) {
            row.StageName = 'Closed Won';
        }

        Test.startTest();
        Integer queries = Limits.getQueries();
        Integer statements = Limits.getDmlStatements();
        update rows;
        Integer queryDelta = Limits.getQueries() - queries;
        Integer dmlDelta = Limits.getDmlStatements() - statements;
        Test.stopTest();

        Assert.isTrue(queryDelta <= 1, 'Allow one bulk lookup');
        Assert.isTrue(dmlDelta <= 2, 'Allow one parent update and one task insert');
        List<Task> tasks = [SELECT WhatId, OwnerId, Subject, ActivityDate, Status FROM Task];
        Assert.areEqual(200, tasks.size());
        for (Task actual : tasks) {
            Assert.isTrue(pending.remove(actual.WhatId), 'Duplicate or unexpected parent');
            checkTask(actual, actual.WhatId, UserInfo.getUserId());
        }
        Assert.isTrue(pending.isEmpty(), 'Missing follow-up');
    }

    @IsTest
    static void deduplicatesPerOpportunityAndIgnoresUnrelatedTasks() {
        List<Opportunity> rows = new List<Opportunity>{
            deal('Prospecting'), deal('Prospecting'), deal('Prospecting')
        };
        insert rows;
        List<Task> existing = new List<Task>{
            new Task(WhatId = rows[0].Id, Subject = 'Schedule customer kickoff', Status = 'Completed'),
            new Task(WhatId = rows[1].Id, Subject = 'Separate call', Status = 'Not Started')
        };
        insert existing;
        rows[0].StageName = 'Closed Won';
        rows[1].StageName = 'Closed Won';
        rows[2].StageName = 'Closed Lost';

        Test.startTest();
        update rows;
        Test.stopTest();

        Map<Id, Task> tasks = new Map<Id, Task>([
            SELECT Id, WhatId, OwnerId, Subject, ActivityDate, Status FROM Task
        ]);
        Assert.areEqual(3, tasks.size());
        Assert.areEqual('Completed', tasks.remove(existing[0].Id).Status);
        Assert.areEqual('Separate call', tasks.remove(existing[1].Id).Subject);
        checkTask(tasks.values()[0], rows[1].Id, UserInfo.getUserId());
    }
}
