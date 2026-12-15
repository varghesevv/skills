import { Navigate, Route, Routes } from 'react-router-dom'

import { AuthProvider } from './auth/AuthContext'
import {
  RequireAuth,
  RequireAdmin,
  RequireLeader,
  RequireOpenAccount,
  RequireOwner,
  RequireProvider,
  RequireSkillsOwner,
  RequireSearcher,
} from './auth/guards'
import ForgotPassword from './pages/ForgotPassword'
import Landing from './pages/Landing'
import Privacy from './pages/Privacy'
import NotFound from './pages/NotFound'
import Applicants from './pages/person/leader/Applicants'
import Placements from './pages/person/leader/Placements'
import MyGroup from './pages/person/leader/MyGroup'
import Account from './pages/person/Account'
import VouchesReceived from './pages/person/VouchesReceived'
import Leave from './pages/person/Leave'
import Downloads from './pages/person/Downloads'
import AdminLabelsPage from './pages/person/owner/Labels'
import AvailabilityPage from './pages/person/provider/AvailabilityPage'
import Frame from './pages/person/provider/Frame'
import ProfilePage, { SkillsOrProfile } from './pages/person/provider/ProfilePage'
import ProviderPage from './pages/person/search/ProviderPage'
import RatingsGiven from './pages/person/search/RatingsGiven'
import SearchPage from './pages/person/search/SearchPage'
import MyRatings from './pages/person/provider/MyRatings'
import GroupInvitations from './pages/person/leader/GroupInvitations'
import Reports from './pages/person/owner/reports/Reports'
import RunsPage from './pages/person/owner/reports/RunsPage'
import SchedulesPage from './pages/person/owner/reports/SchedulesPage'
import AdminHandoverPage from './pages/person/owner/AdminHandover'
import AdminHandoversPage from './pages/person/owner/AdminHandovers'
import HandoverPage from './pages/person/owner/Handover'
import FeedbackPage from './pages/person/owner/Feedback'
import Views from './pages/person/owner/Views'
import SendFeedback from './pages/person/SendFeedback'
import Churches from './pages/person/owner/Churches'
import StepDownRequests from './pages/person/leader/StepDown'
import Groups from './pages/person/leader/Groups'
import LeadHome from './pages/person/LeadHome'
import Flagged from './pages/person/leader/Flagged'
import AcceptInvitation from './pages/person/AcceptInvitation'
import Moves from './pages/person/Moves'
import Volunteer from './pages/person/Volunteer'
import Volunteers from './pages/person/leader/Volunteers'
import Members from './pages/person/leader/Members'
import PersonDetail from './pages/person/leader/PersonDetail'
import Revoked from './pages/person/leader/Revoked'
import MyVouches from './pages/person/MyVouches'
import Notifications from './pages/person/Notifications'
import PersonHome from './pages/person/PersonHome'
import PersonSignIn from './pages/person/PersonSignIn'
import SignUp from './pages/person/SignUp'
import VouchPage from './pages/person/VouchPage'
import ResetPassword from './pages/ResetPassword'
import Setup from './pages/Setup'
import {
  LEADER_APPLICANTS,
  LEADER_PLACEMENTS,
  ADMIN_GROUPS,
  ADMIN_STEP_DOWNS,
  ADMIN_HOME,
  LEADER_HOME,
  OWNER_HOME,
  OWNER_CHURCHES,
  OWNER_HANDOVER,
  ADMIN_HANDOVER,
  OWNER_ADMIN_HANDOVERS,
  OWNER_FEEDBACK,
  OWNER_VIEWS,
  PERSON_FEEDBACK,
  LEADER_GROUP,
  LEADER_INVITATIONS,
  ADMIN_REPORTS,
  OWNER_LABELS,
  OWNER_REPORT_HISTORY,
  OWNER_REPORT_SCHEDULES,
  PERSON_ACCOUNT,
  PERSON_DOWNLOADS,
  PERSON_LEAVE,
  PERSON_AVAILABILITY,
  PERSON_PROFILE,
  PERSON_PROVIDERS,
  PERSON_RATINGS,
  PERSON_RATINGS_GIVEN,
  PERSON_SEARCH,
  PERSON_SKILLS,
  LEADER_FLAGGED,
  LEADER_MEMBERS,
  LEADER_REVOKED,
  LEADER_PERSON,
  PERSON_VOLUNTEER,
  ADMIN_VOLUNTEERS,
  PERSON_MOVES,
  PERSON_HOME,
  PERSON_NOTIFICATIONS,
  PERSON_SIGN_IN,
  PERSON_SIGN_UP,
  PRIVACY,
  PERSON_VOUCHES,
  PERSON_VOUCHES_RECEIVED,
} from './portals/config'
import PersonLayout from './shell/PersonLayout'
import PublicLayout from './shell/PublicLayout'

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route index element={<Landing />} />
          <Route path="login/*" element={<Navigate to={PERSON_SIGN_IN} replace />} />
          <Route path="register/*" element={<Navigate to={PERSON_SIGN_UP} replace />} />
          <Route path={PERSON_SIGN_IN.slice(1)} element={<PersonSignIn />} />
          <Route path={PERSON_SIGN_UP.slice(1)} element={<SignUp />} />
          <Route path="join/:token" element={<SignUp />} />
          <Route path="invite/:token" element={<AcceptInvitation />} />
          <Route path={PRIVACY.slice(1)} element={<Privacy />} />
          <Route path="forgot-password" element={<ForgotPassword />} />
          <Route path="reset-password" element={<ResetPassword />} />
          <Route path="set-password" element={<ResetPassword mode="set" />} />
          <Route path="setup" element={<Setup />} />
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route element={<RequireAuth />}>
          <Route element={<PersonLayout />}>
            <Route path={PERSON_HOME.slice(1)} element={<PersonHome />} />
            <Route path={PERSON_VOLUNTEER.slice(1)} element={<Volunteer />} />
            <Route path={PERSON_MOVES.slice(1)} element={<Moves />} />
            <Route path={PERSON_VOUCHES.slice(1)} element={<MyVouches />} />
            <Route path={PERSON_NOTIFICATIONS.slice(1)} element={<Notifications />} />
            <Route path="vouch/:token" element={<VouchPage />} />
            <Route element={<RequireOpenAccount />}>
              <Route path={PERSON_ACCOUNT.slice(1)} element={<Account />} />
              <Route path={PERSON_VOUCHES_RECEIVED.slice(1)} element={<VouchesReceived />} />
              <Route path={PERSON_DOWNLOADS.slice(1)} element={<Downloads />} />
              <Route path={PERSON_FEEDBACK.slice(1)} element={<SendFeedback />} />
              <Route path={PERSON_LEAVE.slice(1)} element={<Leave />} />
            </Route>
            <Route element={<RequireSearcher />}>
              <Route path={PERSON_SEARCH.slice(1)} element={<SearchPage />} />
              <Route path={`${PERSON_PROVIDERS.slice(1)}/:id`} element={<ProviderPage />} />
              <Route path={PERSON_RATINGS_GIVEN.slice(1)} element={<RatingsGiven />} />
            </Route>
            <Route element={<RequireProvider />}>
              <Route element={<Frame />}>
                <Route path={PERSON_PROFILE.slice(1)} element={<ProfilePage />} />
                <Route path={PERSON_AVAILABILITY.slice(1)} element={<AvailabilityPage />} />
              </Route>
              <Route path={PERSON_RATINGS.slice(1)} element={<MyRatings />} />
            </Route>
            <Route element={<RequireSkillsOwner />}>
              <Route element={<Frame />}>
                <Route path={PERSON_SKILLS.slice(1)} element={<SkillsOrProfile />} />
              </Route>
            </Route>
            <Route element={<RequireLeader />}>
              <Route path={OWNER_LABELS.slice(1)} element={<RequireOwner />}>
                <Route
                  index
                  element={
                    <Frame>
                      <AdminLabelsPage />
                    </Frame>
                  }
                />
              </Route>
              <Route path={LEADER_HOME.slice(1)} element={<LeadHome id="church" />} />
              <Route path={ADMIN_HOME.slice(1)} element={<RequireAdmin />}>
                <Route index element={<LeadHome id="admin" />} />
              </Route>
              <Route path={OWNER_HOME.slice(1)} element={<RequireOwner />}>
                <Route index element={<LeadHome id="owner" />} />
              </Route>
              <Route path={LEADER_APPLICANTS.slice(1)} element={<Applicants />} />
              <Route path={LEADER_PLACEMENTS.slice(1)} element={<Placements />} />
              <Route path={LEADER_MEMBERS.slice(1)} element={<Members />} />
              <Route path={ADMIN_GROUPS.slice(1)} element={<RequireAdmin />}>
                <Route index element={<Groups />} />
              </Route>
              <Route path={ADMIN_VOLUNTEERS.slice(1)} element={<RequireAdmin />}>
                <Route index element={<Volunteers />} />
              </Route>
              <Route path={ADMIN_STEP_DOWNS.slice(1)} element={<RequireAdmin />}>
                <Route index element={<StepDownRequests />} />
              </Route>
              <Route path={OWNER_HANDOVER.slice(1)} element={<RequireAdmin />}>
                <Route index element={<HandoverPage />} />
              </Route>
              <Route path={ADMIN_HANDOVER.slice(1)} element={<RequireAdmin />}>
                <Route index element={<AdminHandoverPage />} />
              </Route>
              <Route path={OWNER_ADMIN_HANDOVERS.slice(1)} element={<RequireOwner />}>
                <Route index element={<AdminHandoversPage />} />
              </Route>
              <Route path={ADMIN_REPORTS.slice(1)} element={<RequireAdmin />}>
                <Route index element={<Reports />} />
              </Route>
              <Route path={OWNER_REPORT_HISTORY.slice(1)} element={<RequireOwner />}>
                <Route
                  index
                  element={
                    <Frame>
                      <RunsPage />
                    </Frame>
                  }
                />
              </Route>
              <Route path={OWNER_REPORT_SCHEDULES.slice(1)} element={<RequireOwner />}>
                <Route
                  index
                  element={
                    <Frame>
                      <SchedulesPage />
                    </Frame>
                  }
                />
              </Route>
              <Route path={OWNER_VIEWS.slice(1)} element={<RequireOwner />}>
                <Route index element={<Views />} />
              </Route>
              <Route path={OWNER_FEEDBACK.slice(1)} element={<RequireOwner />}>
                <Route index element={<FeedbackPage />} />
              </Route>
              <Route path={OWNER_CHURCHES.slice(1)} element={<RequireOwner />}>
                <Route index element={<Churches />} />
              </Route>
              <Route path={LEADER_GROUP.slice(1)} element={<MyGroup />} />
              <Route path={LEADER_INVITATIONS.slice(1)} element={<GroupInvitations />} />
              <Route path={LEADER_FLAGGED.slice(1)} element={<Flagged />} />
              <Route path={LEADER_REVOKED.slice(1)} element={<Revoked />} />
              <Route path={`${LEADER_PERSON.slice(1)}/:id`} element={<PersonDetail />} />
            </Route>
          </Route>
        </Route>
      </Routes>
    </AuthProvider>
  )
}
