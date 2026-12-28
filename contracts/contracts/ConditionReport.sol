// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title ConditionReport
/// @notice Dated condition reports for physical items, and countersignatures from people who saw them.
/// @dev Condition only. Nothing here says an item is genuine or what it is worth.
///      Holds no funds, has no admin and no upgrade path. Reports can't be edited or removed.
contract ConditionReport {
    struct Item {
        address owner;
        uint8 kind; // 0 watch, 1 card, 2 camera, 3 vinyl, 4 sneakers, 5 other
        string name;
        uint16 year; // 0 = unknown
        uint64 at;
    }

    struct Report {
        uint256 item;
        address by;
        uint8 grade; // 0 like new, 1 very good, 2 good, 3 worn, 4 for parts
        uint8 marks;
        string cid; // content address of the report JSON
        bytes32 hash; // keccak256 of the exact report JSON bytes
        uint64 at;
    }

    struct Signature {
        address by;
        bool matches;
        string note;
        uint64 at;
    }

    uint8 public constant MAX_KIND = 5;
    uint8 public constant MAX_GRADE = 4;
    uint256 public constant MAX_NAME = 80;
    uint256 public constant MAX_CID = 100;
    uint256 public constant MAX_NOTE = 480; // bytes: 120 characters at 4 bytes each
    uint256 public constant MAX_SIGNATURES = 10;

    event ItemAdded(uint256 indexed id, address indexed owner, uint8 kind, string name, uint16 year);
    event Published(
        uint256 indexed id, uint256 indexed item, address indexed by, uint8 grade, uint8 marks, string cid, bytes32 hash
    );
    event Countersigned(uint256 indexed report, address indexed by, bool matches, string note);
    event Transferred(uint256 indexed item, address indexed from, address indexed to);

    error NotFound();
    error NotOwner();
    error OwnReport();
    error AlreadySigned();
    error SignaturesFull();
    error BadInput();

    Item[] private _items;
    Report[] private _reports;
    uint256 private _signed;

    mapping(uint256 => uint256[]) private _reportsOf;
    mapping(uint256 => Signature[]) private _signaturesOf;
    mapping(address => uint256[]) private _itemsOf;
    mapping(uint256 => uint256) private _slot; // item id => position in its owner's list
    mapping(uint256 => mapping(address => bool)) public hasSigned;

    // ids start at 1, so 0 always means "none"

    function addItem(uint8 kind, string calldata name, uint16 year) external returns (uint256 id) {
        uint256 len = bytes(name).length;
        if (kind > MAX_KIND || len == 0 || len > MAX_NAME) revert BadInput();
        _items.push(Item(msg.sender, kind, name, year, uint64(block.timestamp)));
        id = _items.length;
        _give(id, msg.sender);
        emit ItemAdded(id, msg.sender, kind, name, year);
    }

    function publish(uint256 item, uint8 grade, uint8 marks, string calldata cid, bytes32 hash)
        external
        returns (uint256 id)
    {
        if (_item(item).owner != msg.sender) revert NotOwner();
        uint256 len = bytes(cid).length;
        if (grade > MAX_GRADE || len == 0 || len > MAX_CID || hash == bytes32(0)) revert BadInput();
        _reports.push(Report(item, msg.sender, grade, marks, cid, hash, uint64(block.timestamp)));
        id = _reports.length;
        _reportsOf[item].push(id);
        emit Published(id, item, msg.sender, grade, marks, cid, hash);
    }

    /// @notice Say whether the item in front of you matches a report.
    /// @dev Blocked for the current owner and for whoever published the report, so handing the item
    ///      to someone else doesn't let the publisher sign their own work.
    function countersign(uint256 report, bool matches, string calldata note) external {
        Report storage r = _report(report);
        if (msg.sender == r.by || msg.sender == _items[r.item - 1].owner) revert OwnReport();
        if (hasSigned[report][msg.sender]) revert AlreadySigned();
        Signature[] storage list = _signaturesOf[report];
        if (list.length >= MAX_SIGNATURES) revert SignaturesFull();
        uint256 len = bytes(note).length;
        if (len > MAX_NOTE || (!matches && len == 0)) revert BadInput(); // a "differs" must say what differs
        hasSigned[report][msg.sender] = true;
        list.push(Signature(msg.sender, matches, note, uint64(block.timestamp)));
        _signed++;
        emit Countersigned(report, msg.sender, matches, note);
    }

    function transferItem(uint256 item, address to) external {
        Item storage it = _item(item);
        if (it.owner != msg.sender) revert NotOwner();
        if (to == address(0) || to == msg.sender) revert BadInput();

        uint256[] storage mine = _itemsOf[msg.sender];
        uint256 slot = _slot[item];
        uint256 last = mine[mine.length - 1];
        mine[slot] = last;
        _slot[last] = slot;
        mine.pop();

        it.owner = to;
        _give(item, to);
        emit Transferred(item, msg.sender, to);
    }

    function getItem(uint256 id) external view returns (Item memory) {
        return _item(id);
    }

    function getReport(uint256 id) external view returns (Report memory) {
        return _report(id);
    }

    function reportsOf(uint256 item) external view returns (uint256[] memory) {
        return _reportsOf[item];
    }

    function itemsOf(address owner) external view returns (uint256[] memory) {
        return _itemsOf[owner];
    }

    function signaturesOf(uint256 report) external view returns (Signature[] memory) {
        return _signaturesOf[report];
    }

    /// @return items how many items were added
    /// @return reports how many reports were published
    /// @return countersigned how many countersignatures were left, agreeing or not
    function totals() external view returns (uint256 items, uint256 reports, uint256 countersigned) {
        return (_items.length, _reports.length, _signed);
    }

    function _give(uint256 item, address to) private {
        _slot[item] = _itemsOf[to].length;
        _itemsOf[to].push(item);
    }

    function _item(uint256 id) private view returns (Item storage) {
        if (id == 0 || id > _items.length) revert NotFound();
        return _items[id - 1];
    }

    function _report(uint256 id) private view returns (Report storage) {
        if (id == 0 || id > _reports.length) revert NotFound();
        return _reports[id - 1];
    }
}
