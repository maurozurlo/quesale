import LoginModal from "./LoginModal";
import UserMenu, {type MenuUser} from "./UserMenu";

/**
 * Shows the user menu when someone is logged in, otherwise the login button.
 * There is no real auth yet, so nobody is ever logged in.
 */
export default function NavRightMenu({user}: {user?: MenuUser | null}) {
  return user ? <UserMenu user={user} /> : <LoginModal />;
}
