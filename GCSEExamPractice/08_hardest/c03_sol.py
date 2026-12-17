# GLOBAL VARIABLES

# Both lists of records are sorted by employee age ascending

# Record Format: [Name, Age, Full Time]

employees1 = [
    ["Jane", 17, True],
    ["Mark", 19, False],
    ["Amy", 28, True],
    ["Trevor", 34, True],
    ["Sammy", 43, False],
    ["Alice", 55, True]
]
employees2 = [
    ["Danny", 18, True],
    ["Sammy", 22, False],
    ["Steve", 29, True],
    ["Mary", 36, True],
    ["Cae", 43, False],
    ["Nina", 59, True]
]

fulltime = []
index1 = 0
index2 = 0
nextRecord = []

# MAIN PROGRAM

# merge: take whichever list's next record is younger, keeping only full time
while index1 < len(employees1) or index2 < len(employees2):
    if index2 == len(employees2):
        nextRecord = employees1[index1]
        index1 = index1 + 1
    elif index1 == len(employees1):
        nextRecord = employees2[index2]
        index2 = index2 + 1
    elif employees1[index1][1] <= employees2[index2][1]:
        nextRecord = employees1[index1]
        index1 = index1 + 1
    else:
        nextRecord = employees2[index2]
        index2 = index2 + 1
    if nextRecord[2] == True:
        fulltime.append(nextRecord)

# output the filled fulltime list
print(fulltime)
