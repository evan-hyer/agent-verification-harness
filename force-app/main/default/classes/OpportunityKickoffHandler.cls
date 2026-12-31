// Trigger-only automation. Check all owners' tasks, even when the editor
// cannot see them. The opportunity update and task insert commit together.
public without sharing class OpportunityKickoffHandler {
    private static final String SUBJECT = 'Schedule customer kickoff';

    public static void afterUpdate(List<Opportunity> current, Map<Id, Opportunity> prior) {
        Map<Id, Id> ownerByOpportunity = new Map<Id, Id>();
        for (Opportunity deal : current) {
            if (!prior.get(deal.Id).IsClosed && deal.IsWon) {
                ownerByOpportunity.put(deal.Id, deal.OwnerId);
            }
        }
        if (ownerByOpportunity.isEmpty()) {
            return;
        }

        // The sample identifies a kickoff by opportunity and subject.
        // Completed and archived tasks still count when a deal is re-won.
        Set<Id> dealIds = ownerByOpportunity.keySet();
        for (Task existing : [
            SELECT WhatId FROM Task
            WHERE WhatId IN :dealIds AND Subject = :SUBJECT AND IsDeleted = false
            WITH SYSTEM_MODE ALL ROWS
        ]) {
            ownerByOpportunity.remove(existing.WhatId);
        }

        Date due = Date.today().addDays(1);
        List<Task> followUps = new List<Task>();
        for (Id dealId : ownerByOpportunity.keySet()) {
            followUps.add(new Task(
                WhatId = dealId,
                OwnerId = ownerByOpportunity.get(dealId),
                Subject = SUBJECT,
                ActivityDate = due,
                Status = 'Not Started'
            ));
        }
        if (!followUps.isEmpty()) {
            insert as system followUps;
        }
    }
}
