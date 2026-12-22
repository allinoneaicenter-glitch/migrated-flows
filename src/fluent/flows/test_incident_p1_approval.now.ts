import '@servicenow/sdk/global'
import { Flow, wfa, action, trigger } from '@servicenow/sdk/automation'

export const testIncidentP1ApprovalFlow = Flow(
    {
        $id: Now.ID['test_incident_p1_approval_flow'],
        name: 'Test Incident P1 Approval',
        runAs: 'system',
    },
    wfa.trigger(
        trigger.record.created,
        { $id: Now.ID['test_incident_p1_approval_trigger'] },
        { table: 'incident', condition: 'priority=1', run_flow_in: 'background' }
    ),
    (params) => {
        // Legacy activity: "Ask For Approval from the manager of the Caller"
        const approval = wfa.action(
            action.core.askForApproval,
            { $id: Now.ID['test_incident_p1_approval_manager_approval'] },
            {
                record: wfa.dataPill(params.trigger.current, 'reference'),
                table: 'incident',
                approval_reason: 'Manager approval required for P1 incident',
                approval_conditions: wfa.approvalRules({
                    conditionType: 'OR',
                    ruleSets: [
                        {
                            action: 'ApprovesRejects',
                            conditionType: 'AND',
                            rules: [
                                [
                                    {
                                        ruleType: 'Any',
                                        users: [wfa.dataPill(params.trigger.current.caller_id.manager, 'reference')],
                                        groups: [],
                                        manual: false,
                                    },
                                ],
                            ],
                        },
                    ],
                }),
                due_date: wfa.approvalDueDate({
                    action: 'reject',
                    dateType: 'actual',
                    date: '{}',
                    duration: 5,
                    durationType: 'days',
                    daysSchedule: '',
                }),
            }
        )

        // Legacy activity: "If the Approval State of step 1 is approved"
        wfa.flowLogic.if(
            {
                $id: Now.ID['test_incident_p1_approval_if_approved'],
                condition: `${wfa.dataPill(approval.approval_state, 'choice')}=approved`,
            },
            () => {
                // Legacy activity: "Update the trigger record: set state to '2' (In Progress) and work notes to 'Manager approved'"
                wfa.action(action.core.updateRecord, { $id: Now.ID['test_incident_p1_approval_update_approved'] }, {
                    table_name: 'incident',
                    record: wfa.dataPill(params.trigger.current, 'reference'),
                    values: TemplateValue({ state: 2, work_notes: 'Manager approved' }),
                })
            }
        )

        wfa.flowLogic.else({ $id: Now.ID['test_incident_p1_approval_else_rejected'] }, () => {
            // Legacy activity: "Update the trigger record: set work notes to 'Manager rejected'"
            wfa.action(action.core.updateRecord, { $id: Now.ID['test_incident_p1_approval_update_rejected'] }, {
                table_name: 'incident',
                record: wfa.dataPill(params.trigger.current, 'reference'),
                values: TemplateValue({ work_notes: 'Manager rejected' }),
            })
        })

        // Legacy activity: "Log: 'P1 approval flow completed'"
        wfa.action(action.core.log, { $id: Now.ID['test_incident_p1_approval_log_completed'] }, {
            log_level: 'info',
            log_message: 'P1 approval flow completed',
        })
    }
)
